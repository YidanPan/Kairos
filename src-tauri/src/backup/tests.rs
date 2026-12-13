use super::*;

fn fixture(directory: &Path) -> Connection {
    storage::open(directory).unwrap()
}

fn add_task(database: &Connection, id: &str, title: &str) {
    database
        .execute(
            "INSERT INTO tasks(id,title) VALUES (?1,?2)",
            params![id, title],
        )
        .unwrap();
}

fn titles(database: &Connection) -> Vec<String> {
    let mut statement = database
        .prepare("SELECT title FROM tasks ORDER BY id")
        .unwrap();
    statement
        .query_map([], |row| row.get(0))
        .unwrap()
        .collect::<rusqlite::Result<_>>()
        .unwrap()
}

#[test]
fn merge_keeps_current_records_and_restores_reminder_relationships_once() {
    let source = tempfile::tempdir().unwrap();
    let target = tempfile::tempdir().unwrap();
    let incoming = fixture(source.path());
    let current = fixture(target.path());
    incoming
        .execute(
            "INSERT INTO categories VALUES ('source','Work','#555555')",
            [],
        )
        .unwrap();
    current
        .execute(
            "INSERT INTO categories VALUES ('local','work','#223344')",
            [],
        )
        .unwrap();
    add_task(&incoming, "same", "Old title");
    add_task(&current, "same", "Current title");
    add_task(&incoming, "added", "From backup");
    for (db, id, title, occurrence) in [
        (&incoming, "stale", "Stale occurrence", "2026-11-21"),
        (&current, "active", "Current occurrence", "2026-11-22"),
    ] {
        let rule =
            r#"{"frequency":"days","interval":1,"weekdays":[],"monthDay":null,"endDate":null}"#;
        db.execute("INSERT INTO recurrence_series(id,anchor_date,rule,title,priority,notes) VALUES ('same-series','2026-11-21',?1,'Routine','medium','')", [rule]).unwrap();
        add_task(db, id, title);
        db.execute(
            "UPDATE tasks SET series_id='same-series',occurrence_on=?2 WHERE id=?1",
            params![id, occurrence],
        )
        .unwrap();
    }
    incoming
        .execute("UPDATE tasks SET category_id='source' WHERE id='added'", [])
        .unwrap();
    incoming.execute("INSERT INTO subtasks(id,task_id,title,position) VALUES ('sub','added','From backup child',1)", []).unwrap();
    for (db, id) in [(&incoming, "added"), (&current, "same")] {
        db.execute("INSERT INTO reminder_batches(id,task_id,created_at,first_due_at,count,silent,snoozed_for) VALUES (1,?1,100,100,1,1,400)", [id]).unwrap();
    }
    incoming
        .execute(
            "INSERT INTO reminder_receipts VALUES ('added','snooze:1',400)",
            [],
        )
        .unwrap();
    incoming
        .execute(
            "INSERT INTO reminder_activation_tokens VALUES (1,'fixture',100)",
            [],
        )
        .unwrap();
    let source_file = before_change(source.path()).unwrap();
    let snapshot = read_only(&source_file).unwrap();
    assert_eq!(
        snapshot
            .query_row(
                "SELECT count(*) FROM reminder_activation_tokens",
                [],
                |row| row.get::<_, i64>(0)
            )
            .unwrap(),
        0
    );
    let (prepared, preview) = stage(target.path(), &source_file).unwrap();
    assert_eq!(
        (
            preview.current_tasks,
            preview.backup_tasks,
            preview.merge_additions
        ),
        (2, 3, 1)
    );
    apply_restore(target.path(), &prepared, RestoreMode::Merge).unwrap();
    apply_restore(target.path(), &prepared, RestoreMode::Merge).unwrap();
    assert_eq!(
        titles(&current),
        ["Current occurrence", "From backup", "Current title"]
    );
    let mapped: String = current
        .query_row(
            "SELECT category_id FROM tasks WHERE id='added'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(mapped, "local");
    let receipt: String = current
        .query_row(
            "SELECT token FROM reminder_receipts WHERE task_id='added'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(receipt, "snooze:2");
    assert_eq!(
        current
            .query_row("SELECT count(*) FROM reminder_batches", [], |row| row
                .get::<_, i64>(0))
            .unwrap(),
        2
    );
    assert_eq!(
        current
            .query_row("SELECT count(*) FROM subtasks", [], |row| row
                .get::<_, i64>(0))
            .unwrap(),
        1
    );
    check_integrity(&current).unwrap();
}

#[test]
fn replace_recovers_settings_and_wav_and_failed_restore_is_atomic() {
    let source = tempfile::tempdir().unwrap();
    let target = tempfile::tempdir().unwrap();
    let incoming = fixture(source.path());
    let current = fixture(target.path());
    add_task(&incoming, "a", "Historical task");
    add_task(&current, "b", "Current task");
    incoming
        .execute("INSERT INTO app_settings VALUES ('task-sort','manual')", [])
        .unwrap();
    incoming
        .execute(
            "INSERT INTO app_assets VALUES ('notification.wav',X'52494646')",
            [],
        )
        .unwrap();
    let source_file = before_change(source.path()).unwrap();
    let (prepared, _) = stage(target.path(), &source_file).unwrap();
    let damaged = fixture(prepared.staging.path());
    damaged.execute("DROP TABLE app_assets", []).unwrap();
    assert!(apply_restore(target.path(), &prepared, RestoreMode::Replace).is_err());
    assert_eq!(titles(&current), ["Current task"]);
    drop(damaged);
    let failed_staging = prepared.staging.path().to_owned();
    drop(prepared);
    assert!(!failed_staging.exists());
    let (prepared, _) = stage(target.path(), &source_file).unwrap();
    let safety = apply_restore(target.path(), &prepared, RestoreMode::Replace).unwrap();
    assert_eq!(titles(&current), ["Historical task"]);
    assert_eq!(
        current
            .query_row(
                "SELECT value FROM app_settings WHERE key='task-sort'",
                [],
                |row| row.get::<_, String>(0)
            )
            .unwrap(),
        "manual"
    );
    assert_eq!(
        current
            .query_row("SELECT length(contents) FROM app_assets", [], |row| row
                .get::<_, i64>(0))
            .unwrap(),
        4
    );
    let before = read_only(&safety.directory.join(&safety.backups[0].name)).unwrap();
    assert_eq!(titles(&before), ["Current task"]);
}

#[test]
fn malformed_files_and_schema_are_rejected_and_rotation_keeps_unrelated_files() {
    let folder = tempfile::tempdir().unwrap();
    let current = fixture(folder.path());
    add_task(&current, "a", "Kept");
    let corrupt = folder.path().join("not-a-database.sqlite3");
    fs::write(&corrupt, b"invalid file").unwrap();
    assert!(stage(folder.path(), &corrupt).is_err());
    let fake = folder.path().join("other.sqlite3");
    let fake_db = Connection::open(&fake).unwrap();
    fake_db
        .execute_batch("CREATE TABLE tasks(id); PRAGMA user_version=7;")
        .unwrap();
    assert!(stage(folder.path(), &fake).is_err());
    let future = folder.path().join("future.sqlite3");
    snapshot(&current, &future, false).unwrap();
    let future_db = Connection::open(&future).unwrap();
    future_db.pragma_update(None, "user_version", 10).unwrap();
    drop(future_db);
    let future_bytes = fs::read(&future).unwrap();
    assert!(stage(folder.path(), &future).is_err());
    assert_eq!(fs::read(&future).unwrap(), future_bytes);
    assert_eq!(titles(&current), ["Kept"]);
    let backup_folder = folder.path().join("backups");
    fs::create_dir(&backup_folder).unwrap();
    for day in 1..=31 {
        fs::write(
            backup_folder.join(format!("Kairos-202510{day:02}T101010.000000000Z.sqlite3")),
            [],
        )
        .unwrap();
    }
    let unrelated = backup_folder.join("my-archive.sqlite3");
    fs::write(&unrelated, b"keep").unwrap();
    before_change(folder.path()).unwrap();
    assert_eq!(list_backups(&backup_folder).unwrap().len(), 30);
    assert!(unrelated.is_file());
}

#[test]
fn preview_uses_a_private_copy_and_restore_uses_the_previewed_contents() {
    let source = tempfile::tempdir().unwrap();
    let target = tempfile::tempdir().unwrap();
    let incoming = fixture(source.path());
    let current = fixture(target.path());
    add_task(&incoming, "a", "Previewed");
    add_task(&current, "b", "Local");
    let original = source.path().join(storage::FILE_NAME);
    let original_bytes = fs::read(&original).unwrap();
    let current_path = target.path().join(storage::FILE_NAME);
    let current_bytes = fs::read(&current_path).unwrap();

    let (prepared, preview) = stage(target.path(), &original).unwrap();
    assert_eq!(preview.backup_tasks, 1);
    assert_eq!(fs::read(&original).unwrap(), original_bytes);
    assert_eq!(fs::read(&current_path).unwrap(), current_bytes);
    let staged_path = prepared.staging.path().to_owned();

    add_task(&incoming, "c", "Added after preview");
    let changed_bytes = fs::read(&original).unwrap();
    apply_restore(target.path(), &prepared, RestoreMode::Replace).unwrap();
    assert_eq!(titles(&current), ["Previewed"]);
    assert_eq!(titles(&incoming), ["Previewed", "Added after preview"]);
    assert_eq!(fs::read(&original).unwrap(), changed_bytes);
    drop(prepared);
    assert!(!staged_path.exists());
}

#[test]
fn imports_reject_sidecars_and_exports_normalize_a_live_wal_database() {
    let source = tempfile::tempdir().unwrap();
    let target = tempfile::tempdir().unwrap();
    let incoming = fixture(source.path());
    let current = fixture(target.path());
    add_task(&current, "local", "Local");
    let original = source.path().join(storage::FILE_NAME);
    let current_path = target.path().join(storage::FILE_NAME);
    let current_bytes = fs::read(&current_path).unwrap();
    let mode: String = incoming
        .query_row("PRAGMA journal_mode = WAL", [], |row| row.get(0))
        .unwrap();
    assert_eq!(mode, "wal");
    add_task(&incoming, "snapshot", "Committed in WAL");

    let wal = source.path().join("kairos.sqlite3-wal");
    let shm = source.path().join("kairos.sqlite3-shm");
    let original_bytes = fs::read(&original).unwrap();
    let wal_bytes = fs::read(&wal).unwrap();
    let shm_bytes = fs::read(&shm).unwrap();
    assert!(stage(target.path(), &original).is_err());
    assert_eq!(fs::read(&original).unwrap(), original_bytes);
    assert_eq!(fs::read(&wal).unwrap(), wal_bytes);
    assert_eq!(fs::read(&shm).unwrap(), shm_bytes);

    let incomplete = source.path().join("incomplete.sqlite3");
    fs::write(&incomplete, &original_bytes).unwrap();
    assert!(stage(target.path(), &incomplete).is_err());

    let snapshot_file = source.path().join("standalone.sqlite3");
    snapshot(&incoming, &snapshot_file, false).unwrap();
    let snapshot_bytes = fs::read(&snapshot_file).unwrap();
    for name in [
        "standalone.sqlite3-wal",
        "standalone.sqlite3-shm",
        "standalone.sqlite3-journal",
    ] {
        let sidecar = source.path().join(name);
        fs::write(&sidecar, b"incomplete sidecar").unwrap();
        assert!(stage(target.path(), &snapshot_file).is_err());
        assert_eq!(fs::read(&sidecar).unwrap(), b"incomplete sidecar");
        fs::remove_file(sidecar).unwrap();
    }
    assert!(fs::read_dir(target.path()).unwrap().all(|entry| !entry
        .unwrap()
        .file_name()
        .to_string_lossy()
        .starts_with("kairos-restore-")));
    assert_eq!(fs::read(&current_path).unwrap(), current_bytes);
    assert_eq!(fs::read(&snapshot_file).unwrap(), snapshot_bytes);

    let (prepared, preview) = stage(target.path(), &snapshot_file).unwrap();
    assert_eq!(preview.backup_tasks, 1);
    apply_restore(target.path(), &prepared, RestoreMode::Merge).unwrap();
    assert_eq!(titles(&current), ["Local", "Committed in WAL"]);
    assert_eq!(fs::read(&snapshot_file).unwrap(), snapshot_bytes);
}

#[test]
fn backup_copy_surfaces_sqlite_full_without_changing_source() {
    let temp = tempfile::tempdir().unwrap();
    let source = Connection::open(temp.path().join("source.sqlite3")).unwrap();
    source
        .execute_batch(
            "CREATE TABLE fixture (payload BLOB); INSERT INTO fixture VALUES (zeroblob(262144));",
        )
        .unwrap();
    let mut target = Connection::open(temp.path().join("limited.sqlite3")).unwrap();
    let limit: u32 = target
        .query_row("PRAGMA max_page_count = 2", [], |row| row.get(0))
        .unwrap();
    assert_eq!(limit, 2);
    let message = copy_database(&source, &mut target).unwrap_err();
    assert!(message.contains("database or disk is full"), "{message}");
    let length: i64 = source
        .query_row("SELECT length(payload) FROM fixture", [], |row| row.get(0))
        .unwrap();
    assert_eq!(length, 262144);
}

#[test]
fn merged_purged_completion_is_relinked_and_undoable() {
    let folder = tempfile::tempdir().unwrap();
    let mut db = fixture(folder.path());
    let today = Local::now().date_naive();
    add_task(&db, "a", "Read");
    let tx = db.transaction().unwrap();
    crate::tasks::advanced::set_completed(&tx, "a", true, today).unwrap();
    tx.commit().unwrap();
    let saved = before_change(folder.path()).unwrap();
    db.execute("DELETE FROM tasks WHERE id='a'", []).unwrap();
    let (prepared, _) = stage(folder.path(), &saved).unwrap();
    for _ in 0..2 {
        apply_restore(folder.path(), &prepared, RestoreMode::Merge).unwrap();
    }
    let tx = db.transaction().unwrap();
    assert_eq!(
        tx.query_row("SELECT count(*) FROM task_completions", [], |r| r
            .get::<_, i64>(0))
            .unwrap(),
        1
    );
    crate::tasks::advanced::set_completed(&tx, "a", false, today).unwrap();
    assert_eq!(
        tx.query_row(
            "SELECT count(*) FROM task_completions WHERE restored_at IS NULL",
            [],
            |r| r.get::<_, i64>(0)
        )
        .unwrap(),
        0
    );
}

#[test]
fn encrypted_folder_preview_merges_missing_tasks_and_preserves_local_edits() {
    let source = tempfile::tempdir().unwrap();
    let target = tempfile::tempdir().unwrap();
    let shared = tempfile::tempdir().unwrap();
    let password = "just a test passphrase";
    let local = fixture(target.path());
    add_task(&local, "a", "edited");
    let incoming = fixture(source.path());
    add_task(&incoming, "a", "original");
    add_task(&incoming, "b", "new");
    let (_, first) = prepare_sync(target.path(), shared.path(), password).unwrap();
    assert_eq!(first.merge_additions, 0);
    let snapshot = before_change(source.path()).unwrap();
    let path = shared.path().join("Kairos-Sync.kairos");
    portable::encrypt(&snapshot, &path, password).unwrap();
    let (prepared, preview) = prepare_sync(target.path(), shared.path(), password).unwrap();
    assert_eq!(preview.merge_additions, 1);
    apply_restore(target.path(), &prepared, RestoreMode::Merge).unwrap();
    assert_eq!(titles(&local), ["edited", "new"]);
}
