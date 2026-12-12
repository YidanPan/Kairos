use rusqlite::{Connection, TransactionBehavior};
use std::{error::Error, fmt, fs, path::Path, time::Duration};

pub const FILE_NAME: &str = "kairos.sqlite3";
pub const NOTIFICATION_SOUND: &str = "notification.wav";
const MIGRATIONS: &[&str] = &[
    include_str!("../migrations/001_initial.sql"),
    include_str!("../migrations/002_app_settings.sql"),
    include_str!("../migrations/003_tasks.sql"),
    include_str!("../migrations/004_advanced_tasks.sql"),
    include_str!("../migrations/005_reminders.sql"),
    include_str!("../migrations/006_statistics.sql"),
    include_str!("../migrations/007_data.sql"),
    include_str!("../migrations/008_notification_activation.sql"),
    include_str!("../migrations/009_history.sql"),
];

#[derive(Debug)]
pub enum StorageError {
    Directory(std::io::Error),
    Database(rusqlite::Error),
    NewerSchema(u32),
    Snapshot(String),
}

impl fmt::Display for StorageError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Directory(error) => {
                write!(formatter, "Could not create the data directory ({error})")
            }
            Self::Database(error) => write!(
                formatter,
                "SQLite could not open or migrate the database ({error})"
            ),
            Self::Snapshot(reason) => {
                write!(formatter, "Could not save the pre-upgrade backup. {reason}")
            }
            Self::NewerSchema(version) => write!(
                formatter,
                "Database version {version} requires a newer version of Kairos"
            ),
        }
    }
}

impl Error for StorageError {
    fn source(&self) -> Option<&(dyn Error + 'static)> {
        match self {
            Self::Directory(error) => Some(error),
            Self::Database(error) => Some(error),
            Self::NewerSchema(_) | Self::Snapshot(_) => None,
        }
    }
}

impl From<rusqlite::Error> for StorageError {
    fn from(error: rusqlite::Error) -> Self {
        Self::Database(error)
    }
}

pub fn open(data_dir: &Path) -> Result<Connection, StorageError> {
    fs::create_dir_all(data_dir).map_err(StorageError::Directory)?;
    let mut connection = Connection::open(data_dir.join(FILE_NAME))?;
    connection.busy_timeout(Duration::from_secs(5))?;
    connection.pragma_update(None, "foreign_keys", true)?;
    let schema = version(&connection)?;
    if schema as usize == MIGRATIONS.len() {
        return Ok(connection);
    }
    // Serialize the uncommon upgrade path only. Other workers may have opened
    // the same database before the first migration finished.
    static MIGRATION: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _guard = MIGRATION.lock().unwrap_or_else(|e| e.into_inner());
    let schema = version(&connection)?;
    if schema as usize == MIGRATIONS.len() {
        return Ok(connection);
    }
    if schema > 0 && (schema as usize) < MIGRATIONS.len() {
        crate::backup::before_migration(&connection, data_dir).map_err(StorageError::Snapshot)?;
    }
    let legacy_sound = data_dir.join(NOTIFICATION_SOUND);
    let legacy_sound = (schema < 7)
        .then(|| {
            fs::metadata(&legacy_sound)
                .ok()
                .filter(|meta| meta.len() <= 12_000_000)
        })
        .flatten()
        .and_then(|_| fs::read(legacy_sound).ok());
    migrate(&mut connection, MIGRATIONS, legacy_sound.as_deref())?;
    Ok(connection)
}

pub fn version(connection: &Connection) -> rusqlite::Result<u32> {
    connection.pragma_query_value(None, "user_version", |row| row.get(0))
}

pub fn validate_backup_schema(connection: &Connection) -> Result<(), String> {
    let version = version(connection).map_err(|error| error.to_string())? as usize;
    if version == 0 || version > MIGRATIONS.len() {
        return Err("This backup requires a supported Kairos database version.".into());
    }
    let mut expected = Connection::open_in_memory().map_err(|error| error.to_string())?;
    migrate(&mut expected, &MIGRATIONS[..version], None).map_err(|error| error.to_string())?;
    let definition = |connection: &Connection| -> rusqlite::Result<Vec<String>> {
        let mut query = connection.prepare("SELECT sql FROM sqlite_schema WHERE name NOT GLOB 'sqlite_*' AND sql IS NOT NULL ORDER BY type,name")?;
        let rows = query
            .query_map([], |row| Ok(row.get::<_, String>(0)?.replace("\r\n", "\n")))?
            .collect();
        rows
    };
    if definition(connection).map_err(|error| error.to_string())?
        != definition(&expected).map_err(|error| error.to_string())?
    {
        return Err("This file does not contain an intact Kairos database schema.".into());
    }
    Ok(())
}

pub fn migrate_backup(connection: &mut Connection) -> Result<(), StorageError> {
    connection.pragma_update(None, "foreign_keys", true)?;
    migrate(connection, MIGRATIONS, None)
}

fn migrate(
    connection: &mut Connection,
    migrations: &[&str],
    legacy_sound: Option<&[u8]>,
) -> Result<(), StorageError> {
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let version = version(&transaction)?;
    if version as usize > migrations.len() {
        return Err(StorageError::NewerSchema(version));
    }

    for (migration, next_version) in migrations.iter().zip(1u32..).skip(version as usize) {
        transaction.execute_batch(migration)?;
        transaction.pragma_update(None, "user_version", next_version)?;
    }
    if version < 7 && migrations.len() >= 7 {
        if let Some(sound) = legacy_sound
            .filter(|bytes| bytes.len() >= 44 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WAVE")
        {
            transaction.execute(
                "INSERT INTO app_assets(name,contents) VALUES (?1,?2)",
                rusqlite::params![NOTIFICATION_SOUND, sound],
            )?;
        }
    }
    transaction.commit()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_and_reopens_the_database_without_losing_tasks() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("Kairos");
        let connection = open(&path).unwrap();
        assert_eq!(version(&connection).unwrap() as usize, MIGRATIONS.len());
        connection
            .execute(
                "INSERT INTO tasks (id, title) VALUES (?1, ?2)",
                ["task-1", "读书"],
            )
            .unwrap();
        drop(connection);

        let connection = open(&path).unwrap();
        let title: String = connection
            .query_row("SELECT title FROM tasks WHERE id = 'task-1'", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(title, "读书");
    }

    #[test]
    fn historical_schemas_upgrade_and_reopen_with_their_existing_data() {
        for schema in [1, 2, 3, 4, 8] {
            let directory = tempfile::tempdir().unwrap();
            let data = directory.path();
            let mut old = Connection::open(data.join(FILE_NAME)).unwrap();
            old.pragma_update(None, "foreign_keys", true).unwrap();
            migrate(&mut old, &MIGRATIONS[..schema], None).unwrap();
            old.execute("INSERT INTO tasks(id,title) VALUES ('task','Original')", [])
                .unwrap();
            if schema >= 2 {
                old.execute("INSERT INTO app_settings VALUES ('theme','dark')", [])
                    .unwrap();
            }
            if schema >= 3 {
                old.execute_batch(
                    "INSERT INTO categories VALUES ('cat','Work','#000000');
                    UPDATE tasks SET category_id='cat',trashed_at='2026-11-21'
                        WHERE id='task';
                    INSERT INTO tasks(id,title,completed_at,scheduled_date)
                        VALUES ('done','Finished','2026-11-20','2026-11-20');",
                )
                .unwrap();
            }
            if schema >= 4 {
                old.execute_batch(
                    "INSERT INTO recurrence_series(id,anchor_date,rule,title,priority,notes)
                        VALUES ('series','2026-11-20','{}','Repeating','medium','');
                    UPDATE tasks SET series_id='series' WHERE id='task';
                    INSERT INTO subtasks(id,task_id,title,position) VALUES ('sub','task','Child',1);
                    INSERT INTO task_completions(task_id,completed_at,planned_on)
                        VALUES ('done','2026-11-20','2026-11-20');",
                )
                .unwrap();
            }
            if schema == 8 {
                old.execute_batch(
                    "INSERT INTO task_alert_preferences VALUES ('task',1,0,'[]');
                    INSERT INTO reminder_receipts VALUES ('task','fixture',42);
                    INSERT INTO app_assets VALUES ('notification.wav',X'52494646');",
                )
                .unwrap();
            }
            drop(old);

            let wav = b"RIFF\x26\0\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x80\x3e\0\0\x02\0\x10\0data\x02\0\0\0\0\0";
            let legacy_audio = data.join(NOTIFICATION_SOUND);
            if schema < 7 {
                fs::write(&legacy_audio, wav).unwrap();
            }

            for _ in 0..2 {
                let current = open(data).unwrap();
                assert_eq!(
                    version(&current).unwrap() as usize,
                    MIGRATIONS.len(),
                    "schema {schema}"
                );
                validate_backup_schema(&current).unwrap();
                let mut check = current.prepare("PRAGMA foreign_key_check").unwrap();
                assert!(check.query([]).unwrap().next().unwrap().is_none());
                let count = |sql| {
                    current
                        .query_row(sql, [], |row| row.get::<_, i64>(0))
                        .unwrap()
                };
                assert_eq!(
                    count("SELECT count(*) FROM tasks WHERE id='task' AND title='Original'"),
                    1
                );
                assert_eq!(
                    count("SELECT count(*) FROM app_settings WHERE key='theme' AND value='dark'"),
                    i64::from(schema >= 2)
                );
                assert_eq!(count("SELECT count(*) FROM tasks JOIN categories ON category_id=categories.id WHERE tasks.id='task' AND trashed_at='2026-11-21' AND categories.name='Work'"), i64::from(schema >= 3));
                assert_eq!(count("SELECT count(*) FROM task_completions WHERE task_id='done' AND completed_at='2026-11-20'"), i64::from(schema >= 3));
                assert_eq!(count("SELECT count(*) FROM tasks JOIN recurrence_series ON series_id=recurrence_series.id JOIN subtasks ON task_id=tasks.id WHERE tasks.id='task' AND subtasks.title='Child' AND recurrence_series.title='Repeating'"), i64::from(schema >= 4));
                assert_eq!(count("SELECT count(*) FROM task_alert_preferences JOIN reminder_receipts USING(task_id) WHERE task_id='task' AND due_at=42"), i64::from(schema == 8));
                let audio: Vec<u8> = current
                    .query_row(
                        "SELECT contents FROM app_assets WHERE name='notification.wav'",
                        [],
                        |row| row.get(0),
                    )
                    .unwrap();
                if schema < 7 {
                    assert_eq!(audio, wav);
                    assert_eq!(fs::read(&legacy_audio).unwrap(), wav);
                } else {
                    assert_eq!(audio, b"RIFF");
                }
            }
        }
    }

    #[test]
    fn rolls_back_the_schema_and_version_together_on_failure() {
        let mut connection = Connection::open_in_memory().unwrap();
        let result = migrate(&mut connection, &[MIGRATIONS[0], "invalid SQL"], None);
        assert!(matches!(result, Err(StorageError::Database(_))));
        assert_eq!(version(&connection).unwrap(), 0);
        let table_count: i32 = connection
            .query_row(
                "SELECT count(*) FROM sqlite_schema WHERE name = 'tasks'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(table_count, 0);
    }

    #[test]
    fn adds_panel_settings_without_changing_existing_tasks() {
        let mut connection = Connection::open_in_memory().unwrap();
        migrate(&mut connection, &MIGRATIONS[..1], None).unwrap();
        connection
            .execute(
                "INSERT INTO tasks(id, title) VALUES ('existing', 'Read')",
                [],
            )
            .unwrap();

        migrate(&mut connection, MIGRATIONS, None).unwrap();
        connection
            .execute(
                "INSERT INTO app_settings(key, value) VALUES ('panel', '{}')",
                [],
            )
            .unwrap();
        let title: String = connection
            .query_row("SELECT title FROM tasks WHERE id = 'existing'", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(title, "Read");
        assert_eq!(version(&connection).unwrap() as usize, MIGRATIONS.len());
    }

    #[test]
    fn leaves_newer_databases_intact() {
        let mut connection = Connection::open_in_memory().unwrap();
        connection.pragma_update(None, "user_version", 100).unwrap();
        assert!(matches!(
            migrate(&mut connection, MIGRATIONS, None),
            Err(StorageError::NewerSchema(100))
        ));
        assert_eq!(version(&connection).unwrap(), 100);
    }

    #[test]
    fn migrates_existing_completion_timestamps_into_history() {
        let mut connection = Connection::open_in_memory().unwrap();
        connection
            .pragma_update(None, "foreign_keys", true)
            .unwrap();
        migrate(&mut connection, &MIGRATIONS[..3], None).unwrap();
        let stamp = "2026-11-21T12:00:00Z";
        connection.execute("INSERT INTO tasks(id,title,scheduled_date,completed_at) VALUES ('old','Read','2026-11-21',?1)", [stamp]).unwrap();
        migrate(&mut connection, MIGRATIONS, None).unwrap();
        let (finished, planned, key): (String, String, String) = connection
            .query_row(
                "SELECT completed_at,planned_on,task_key FROM task_completions WHERE task_id='old'",
                [],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .unwrap();
        assert_eq!(finished, stamp);
        assert_eq!(planned, "2026-11-21");
        assert_eq!(key, "old");
    }

    #[test]
    fn upgrade_saves_one_readable_previous_version_and_fails_closed_without_it() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(FILE_NAME);
        let mut old = Connection::open(&path).unwrap();
        migrate(&mut old, &MIGRATIONS[..8], None).unwrap();
        old.execute(
            "INSERT INTO tasks(id,title) VALUES('a','Before upgrade')",
            [],
        )
        .unwrap();
        drop(old);
        let folder = dir.path().join("pre-upgrade");
        fs::write(&folder, b"occupied").unwrap();
        assert!(matches!(open(dir.path()), Err(StorageError::Snapshot(_))));
        assert_eq!(version(&Connection::open(&path).unwrap()).unwrap(), 8);
        fs::remove_file(&folder).unwrap();
        for _ in 0..2 {
            assert_eq!(
                version(&open(dir.path()).unwrap()).unwrap() as usize,
                MIGRATIONS.len()
            );
        }
        let mut files = fs::read_dir(folder).unwrap();
        let previous = Connection::open(files.next().unwrap().unwrap().path()).unwrap();
        assert!(files.next().is_none());
        assert_eq!(version(&previous).unwrap(), 8);
        validate_backup_schema(&previous).unwrap();
        let title: String = previous
            .query_row("SELECT title FROM tasks WHERE id='a'", [], |r| r.get(0))
            .unwrap();
        assert_eq!(title, "Before upgrade");
    }

    #[test]
    fn upgrade_from_eight_retires_the_old_undone_merge_duplicate_only() {
        let mut db = Connection::open_in_memory().unwrap();
        migrate(&mut db, &MIGRATIONS[..8], None).unwrap();
        db.execute_batch(
            "INSERT INTO tasks(id,title) VALUES('a','Task');
        INSERT INTO task_completions(task_key,task_id,completed_at,restored_at) VALUES
            ('a',NULL,'2026-12-12T05:00:00Z',NULL),
            ('a','a','2026-12-12T05:00:00Z','2026-12-12T05:05:00Z'),
            ('b',NULL,'2026-12-12T05:00:00Z',NULL);",
        )
        .unwrap();
        migrate(&mut db, MIGRATIONS, None).unwrap();
        let remaining: String = db
            .query_row(
                "SELECT group_concat(task_key) FROM task_completions WHERE restored_at IS NULL",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(remaining, "b");
        validate_backup_schema(&db).unwrap();
    }
}
