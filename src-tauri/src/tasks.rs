use std::collections::HashSet;

use chrono::{Local, NaiveDateTime, NaiveTime};
use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::{backup, storage};

pub(crate) mod advanced;
mod recurrence;
mod statistics;
pub mod undo;
use advanced::{Scope, Subtask, TaskEdits};
use recurrence::Rule;

#[cfg(test)]
mod advanced_tests;
#[cfg(test)]
mod tests;

type BoardResult<T> = Result<T, String>;

#[cfg_attr(test, derive(ts_rs::TS))]
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    id: String,
    title: String,
    category_id: Option<String>,
    #[cfg_attr(test, ts(type = "Priority"))]
    priority: String,
    scheduled_date: Option<String>,
    due_date: Option<String>,
    due_time: Option<String>,
    notes: String,
    created_at: String,
    completed_at: Option<String>,
    trashed_at: Option<String>,
    rescheduled_on: Option<String>,
    #[cfg_attr(test, ts(type = "number"))]
    manual_order: i64,
    series_id: Option<String>,
    origin_series_id: Option<String>,
    occurrence_on: Option<String>,
    skipped_at: Option<String>,
    recurrence: Option<Rule>,
    carry_count: u32,
}

#[cfg_attr(test, derive(ts_rs::TS))]
#[derive(Debug, Serialize)]
struct Category {
    id: String,
    name: String,
    color: String,
}

#[cfg_attr(test, derive(ts_rs::TS))]
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScheduleChange {
    task_id: String,
    previous_date: String,
    next_date: Option<String>,
    changed_at: String,
    automatic: bool,
}

#[cfg_attr(test, derive(ts_rs::TS))]
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Board {
    tasks: Vec<Task>,
    categories: Vec<Category>,
    schedule_history: Vec<ScheduleChange>,
    sort_mode: SortMode,
    subtasks: Vec<Subtask>,
    statistics: statistics::Statistics,
    has_more: bool,
    has_skipped: bool,
}

#[cfg_attr(test, derive(ts_rs::TS))]
#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SortMode {
    Automatic,
    Manual,
}

#[cfg_attr(test, derive(ts_rs::TS))]
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Priority {
    High,
    Medium,
    Low,
}

impl Priority {
    fn as_str(self) -> &'static str {
        match self {
            Self::High => "high",
            Self::Medium => "medium",
            Self::Low => "low",
        }
    }
}

#[cfg_attr(test, derive(ts_rs::TS))]
#[derive(Clone, Debug, Deserialize)]
#[serde(tag = "field", content = "value", rename_all = "camelCase")]
pub enum Change {
    Title(String),
    Category(Option<String>),
    Priority(Priority),
    ScheduledDate(Option<String>),
    Deadline(Deadline),
    Notes(String),
}

#[cfg_attr(test, derive(ts_rs::TS))]
#[derive(Clone, Debug, Deserialize)]
pub struct Deadline {
    date: Option<String>,
    time: Option<String>,
}

#[cfg_attr(test, derive(ts_rs::TS))]
#[cfg_attr(test, ts(rename = "TaskAction"))]
#[derive(Debug, Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Action {
    UndoCompletion {
        id: String,
    },
    AddTasks {
        items: Vec<NewTask>,
    },
    PlanTasks {
        ids: Vec<String>,
        date: Option<String>,
    },
    Create {
        id: String,
        title: String,
    },
    Edit {
        id: String,
        change: Change,
    },
    ConfirmTaskEdits(TaskEdits),
    SetCompleted {
        id: String,
        completed: bool,
    },
    SaveCategory {
        id: String,
        name: String,
        color: String,
    },
    DeleteCategory {
        id: String,
        replacement: Option<String>,
    },
    SetSort {
        mode: SortMode,
    },
    SetRestDays {
        days: Vec<u8>,
    },
    Reorder {
        ids: Vec<String>,
    },
    EditOccurrence {
        id: String,
        change: Change,
        scope: Scope,
    },
    SaveRecurrence {
        id: String,
        rule: Option<Rule>,
        scope: Scope,
    },
    SkipOccurrence {
        id: String,
    },
    TrashTask {
        id: String,
        scope: Scope,
    },
    TrashCompleted {
        ids: Option<Vec<String>>,
    },
    RestoreTrash {
        ids: Vec<String>,
    },
    PurgeTrash {
        ids: Option<Vec<String>>,
    },
    SaveSubtask {
        task_id: String,
        id: String,
        title: String,
    },
    SetSubtaskCompleted {
        task_id: String,
        id: String,
        completed: bool,
    },
    RemoveSubtask {
        task_id: String,
        id: String,
    },
    MoveSubtask {
        task_id: String,
        id: String,
        neighbor_id: String,
    },
}

#[cfg_attr(test, derive(ts_rs::TS))]
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewTask {
    id: String,
    title: String,
    scheduled_date: Option<String>,
    due_date: Option<String>,
    due_time: Option<String>,
    priority: Priority,
    category: Option<String>,
    #[cfg_attr(test, ts(optional))]
    recurrence: Option<Rule>,
    #[cfg_attr(test, ts(optional))]
    notes: Option<String>,
    #[cfg_attr(test, ts(optional))]
    reminders: Option<crate::reminders::TaskPreferences>,
}

#[derive(Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct View {
    archive: Option<String>,
    offset: u32,
    query: String,
    day: String,
    detail: Option<String>,
    statistics: bool,
    #[serde(skip)]
    all: bool,
}

#[tauri::command]
pub async fn task_board(
    app: AppHandle,
    action: Option<Action>,
    view: Option<View>,
) -> BoardResult<Board> {
    let directory = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut database = storage::open(&directory).map_err(|error| error.to_string())?;
        if matches!(
            &action,
            Some(Action::PurgeTrash { .. } | Action::DeleteCategory { .. })
        ) {
            backup::before_change(&directory)?;
        }
        let state = app.state::<undo::Slot>();
        let mut slot = state.0.lock().map_err(|e| e.to_string())?;
        execute_board(
            &mut database,
            action,
            Local::now().naive_local(),
            &view.unwrap_or_default(),
            &mut slot,
        )
    })
    .await
    .map_err(|error| error.to_string())?
}

pub fn complete_from_reminder(
    transaction: &Transaction<'_>,
    id: &str,
    today: chrono::NaiveDate,
) -> BoardResult<()> {
    advanced::set_completed(transaction, id, true, today)
}

#[cfg(test)]
fn board(
    connection: &mut Connection,
    action: Option<Action>,
    now: NaiveDateTime,
) -> BoardResult<Board> {
    read_board(
        connection,
        action,
        now,
        &View {
            all: true,
            statistics: true,
            ..View::default()
        },
    )
}

#[cfg(test)]
fn read_board(
    connection: &mut Connection,
    action: Option<Action>,
    now: NaiveDateTime,
    view: &View,
) -> BoardResult<Board> {
    execute_board(connection, action, now, view, &mut None)
}

fn execute_board(
    connection: &mut Connection,
    action: Option<Action>,
    now: NaiveDateTime,
    view: &View,
    slot: &mut Option<undo::Completion>,
) -> BoardResult<Board> {
    let transaction = connection
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(db_error)?;
    let changed = action.is_some();
    let mut pending = None;
    match action {
        Some(Action::SetCompleted {
            id,
            completed: true,
        }) => {
            pending = undo::Completion::complete(&transaction, id, now.date())?;
        }
        Some(Action::UndoCompletion { id }) => {
            slot.as_ref()
                .ok_or("Undo expired.")?
                .undo(&transaction, &id, now.date())?;
        }
        Some(action) => apply(&transaction, action, now)?,
        None => {}
    }
    carry_forward(&transaction, now).map_err(db_error)?;
    let result = snapshot(&transaction, now.date(), view).map_err(db_error)?;
    transaction.commit().map_err(db_error)?;
    if changed {
        *slot = pending;
    }
    Ok(result)
}

fn db_error(error: rusqlite::Error) -> String {
    format!("Could not save or load tasks ({error})")
}

fn required_text<'a>(value: &'a str, label: &str) -> BoardResult<&'a str> {
    let text = value.trim();
    if text.is_empty() {
        return Err(format!("Enter a {label}."));
    }
    Ok(text)
}

fn validate_date(value: Option<&str>) -> BoardResult<()> {
    if let Some(value) = value {
        if recurrence::date(value).is_none() {
            return Err("Enter a valid date.".into());
        }
    }
    Ok(())
}

fn apply(tx: &Transaction<'_>, action: Action, now: NaiveDateTime) -> BoardResult<()> {
    match action {
        Action::PlanTasks { ids, date } => {
            for id in ids {
                let active:bool=tx.query_row("SELECT EXISTS(SELECT 1 FROM tasks WHERE id=?1 AND completed_at IS NULL AND trashed_at IS NULL AND skipped_at IS NULL)",[&id],|r|r.get(0)).map_err(db_error)?;
                if !active {
                    return Err("This task is unavailable.".into());
                }
                advanced::edit_occurrence(
                    tx,
                    &id,
                    Change::ScheduledDate(date.clone()),
                    Scope::This,
                )?;
            }
        }
        Action::AddTasks { items } => {
            if items.is_empty() || items.len() > 5000 {
                return Err("Choose between 1 and 5000 tasks.".into());
            }
            for item in items.into_iter().rev() {
                let id = required_text(&item.id, "task ID")?;
                let title = required_text(&item.title, "task title")?;
                validate_date(item.scheduled_date.as_deref())?;
                let mut category_id = None;
                if let Some(name) = item.category {
                    let name = required_text(&name, "category name")?;
                    tx.execute("INSERT INTO categories(id,name,color) VALUES(lower(hex(randomblob(16))),?1,'#468078') ON CONFLICT(name) DO NOTHING",[name]).map_err(db_error)?;
                    category_id = Some(
                        tx.query_row("SELECT id FROM categories WHERE name=?1", [name], |r| {
                            r.get::<_, String>(0)
                        })
                        .map_err(db_error)?,
                    );
                }
                tx.execute("INSERT INTO tasks(id,title,scheduled_date,manual_order,priority,category_id,notes) VALUES (?1,?2,?3,(SELECT coalesce(min(manual_order),0)-1 FROM tasks),?4,?5,?6)",params![id,title,item.scheduled_date,item.priority.as_str(),category_id,item.notes.unwrap_or_default()]).map_err(db_error)?;
                edit(
                    tx,
                    id,
                    Change::Deadline(Deadline {
                        date: item.due_date,
                        time: item.due_time,
                    }),
                )?;
                if let Some(reminders) = item.reminders {
                    crate::reminders::save_task(tx, id, &reminders)?;
                }
                if let Some(rule) = item.recurrence {
                    advanced::apply(
                        tx,
                        Action::SaveRecurrence {
                            id: id.to_string(),
                            rule: Some(rule),
                            scope: Scope::Future,
                        },
                        now.date(),
                    )?;
                }
            }
        }
        Action::SetRestDays { days } => statistics::set_rest_days(tx, days)?,
        Action::Create { id, title } => {
            let title = required_text(&title, "task title")?;
            tx.execute(
                "INSERT INTO tasks(id,title,scheduled_date,manual_order) VALUES (?1,?2,?3,(SELECT coalesce(min(manual_order),0)-1 FROM tasks)) ON CONFLICT(id) DO NOTHING",
                params![id, title, now.date().to_string()],
            ).map_err(db_error)?;
        }
        Action::Edit { id, change } => advanced::edit_occurrence(tx, &id, change, Scope::This)?,
        Action::SetCompleted { id, completed } => {
            advanced::set_completed(tx, &id, completed, now.date())?
        }
        Action::SaveCategory { id, name, color } => {
            let name = required_text(&name, "category name")?;
            if color.len() != 7
                || !color.starts_with('#')
                || !color[1..].bytes().all(|byte| byte.is_ascii_hexdigit())
            {
                return Err("Choose a valid category color.".into());
            }
            if tx.query_row("SELECT EXISTS(SELECT 1 FROM categories WHERE name=?1 COLLATE NOCASE AND id<>?2)", params![name,id], |row| row.get::<_, bool>(0)).map_err(db_error)? {
                return Err("A category with this name already exists.".into());
            }
            tx.execute(
                "INSERT INTO categories(id,name,color) VALUES (?1,?2,?3) ON CONFLICT(id) DO UPDATE SET name=excluded.name,color=excluded.color",
                params![id, name, color],
            ).map_err(db_error)?;
        }
        Action::DeleteCategory { id, replacement } => {
            if let Some(replacement) = replacement {
                if replacement == id {
                    return Err("Choose a different category.".into());
                }
                tx.execute(
                    "UPDATE tasks SET category_id=?2 WHERE category_id=?1",
                    params![id, replacement],
                )
                .map_err(db_error)?;
                tx.execute(
                    "UPDATE recurrence_series SET category_id=?2 WHERE category_id=?1",
                    params![id, replacement],
                )
                .map_err(db_error)?;
            }
            tx.execute("DELETE FROM categories WHERE id=?1", [id])
                .map_err(db_error)?;
        }
        Action::SetSort { mode } => {
            let value = match mode {
                SortMode::Automatic => "automatic",
                SortMode::Manual => "manual",
            };
            tx.execute(
                "INSERT INTO app_settings(key,value) VALUES ('task-sort',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                [value],
            ).map_err(db_error)?;
        }
        Action::Reorder { ids } => reorder(tx, &ids)?,
        other => advanced::apply(tx, other, now.date())?,
    }
    Ok(())
}

fn edit(tx: &Transaction<'_>, id: &str, change: Change) -> BoardResult<()> {
    let (column, value) = match change {
        Change::Title(value) => (
            "title",
            Some(required_text(&value, "task title")?.to_owned()),
        ),
        Change::Category(value) => ("category_id", value),
        Change::Priority(priority) => ("priority", Some(priority.as_str().into())),
        Change::Notes(value) => ("notes", Some(value)),
        Change::ScheduledDate(value) => {
            validate_date(value.as_deref())?;
            tx.execute(
                "INSERT INTO task_schedule_history(task_id,previous_date,next_date,automatic) SELECT id,scheduled_date,?2,0 FROM tasks WHERE id=?1 AND scheduled_date IS NOT NULL AND scheduled_date IS NOT ?2",
                params![id, value],
            ).map_err(db_error)?;
            tx.execute(
                "UPDATE tasks SET scheduled_date=?2,rescheduled_on=NULL WHERE id=?1",
                params![id, value],
            )
            .map_err(db_error)?;
            return Ok(());
        }
        Change::Deadline(Deadline { date, time }) => {
            validate_date(date.as_deref())?;
            if let Some(time) = &time {
                if date.is_none()
                    || time.len() != 5
                    || NaiveTime::parse_from_str(time, "%H:%M").is_err()
                {
                    return Err("Choose a due date and a valid due time.".into());
                }
            }
            tx.execute(
                "UPDATE tasks SET due_date=?2,due_time=?3 WHERE id=?1",
                params![id, date, time],
            )
            .map_err(db_error)?;
            return Ok(());
        }
    };
    let count = tx
        .execute(
            &format!("UPDATE tasks SET {column}=?2 WHERE id=?1"),
            params![id, value],
        )
        .map_err(db_error)?;
    if count == 0 {
        return Err("This task is unavailable.".into());
    }
    Ok(())
}

fn reorder(tx: &Transaction<'_>, ids: &[String]) -> BoardResult<()> {
    let selected: HashSet<_> = ids.iter().map(String::as_str).collect();
    if selected.len() != ids.len() {
        return Err("A task appears more than once in the sort order.".into());
    }
    let mut query = tx.prepare("SELECT id FROM tasks WHERE completed_at IS NULL AND trashed_at IS NULL AND skipped_at IS NULL ORDER BY manual_order, created_at DESC, id").map_err(db_error)?;
    let active: Vec<String> = query
        .query_map([], |row| row.get(0))
        .map_err(db_error)?
        .collect::<rusqlite::Result<_>>()
        .map_err(db_error)?;
    if active
        .iter()
        .filter(|id| selected.contains(id.as_str()))
        .count()
        != ids.len()
    {
        return Err("Some tasks changed while sorting. Try again.".into());
    }
    let mut next = ids.iter();
    let mut update = tx
        .prepare("UPDATE tasks SET manual_order=?2 WHERE id=?1 AND manual_order<>?2")
        .map_err(db_error)?;
    for (index, id) in active.iter().enumerate() {
        let id = if selected.contains(id.as_str()) {
            next.next().unwrap_or(id)
        } else {
            id
        };
        update
            .execute(params![id, index as i64])
            .map_err(db_error)?;
    }
    Ok(())
}

fn carry_forward(tx: &Transaction<'_>, now: NaiveDateTime) -> rusqlite::Result<()> {
    let today = now.format("%Y-%m-%d").to_string();
    let time = now.format("%H:%M:%S").to_string();
    let candidates = "completed_at IS NULL AND trashed_at IS NULL AND skipped_at IS NULL AND scheduled_date < ?1
        AND (due_date IS NULL OR due_date > ?1 OR (due_date = ?1 AND coalesce(due_time,'23:59') || ':00' > ?2))";
    tx.execute(
        &format!("INSERT INTO task_schedule_history(task_id,previous_date,next_date,automatic) SELECT id,scheduled_date,?1,1 FROM tasks WHERE {candidates}"),
        params![today,time],
    )?;
    tx.execute(
        &format!("UPDATE tasks SET scheduled_date=?1,rescheduled_on=?1 WHERE {candidates}"),
        params![today, time],
    )?;
    Ok(())
}

fn snapshot(
    tx: &Transaction<'_>,
    today: chrono::NaiveDate,
    view: &View,
) -> rusqlite::Result<Board> {
    tx.execute_batch("CREATE TEMP TABLE IF NOT EXISTS visible_tasks(id TEXT PRIMARY KEY); DELETE FROM visible_tasks;")?;
    let active = if view.all {
        "INSERT INTO visible_tasks SELECT id FROM tasks"
    } else {
        "INSERT INTO visible_tasks SELECT id FROM tasks WHERE completed_at IS NULL AND trashed_at IS NULL AND skipped_at IS NULL"
    };
    tx.execute(active, [])?;
    let mut has_more = false;
    let column = match view.archive.as_deref() {
        Some("completed") => Some("completed_at"),
        Some("trash") => Some("trashed_at"),
        Some("skipped") => Some("skipped_at"),
        _ => None,
    };
    if let Some(column) = column {
        let condition = if column == "trashed_at" {
            ""
        } else {
            "AND trashed_at IS NULL"
        };
        let sql = format!(
            "SELECT id,title,notes FROM tasks WHERE {column} IS NOT NULL {condition}
            AND (?1='' OR date({column},'localtime')=?1)
            ORDER BY {column} DESC,id"
        );
        let mut stmt = tx.prepare(&sql)?;
        let mut rows = stmt.query([&view.day])?;
        let term = view.query.trim().to_lowercase();
        let mut count = 0;
        while let Some(row) = rows.next()? {
            if !term.is_empty()
                && !row.get::<_, String>(1)?.to_lowercase().contains(&term)
                && !row.get::<_, String>(2)?.to_lowercase().contains(&term)
            {
                continue;
            }
            count += 1;
            if count <= view.offset {
                continue;
            }
            if count - view.offset > 50 {
                has_more = true;
                break;
            }
            tx.execute(
                "INSERT OR IGNORE INTO visible_tasks VALUES(?1)",
                [row.get::<_, String>(0)?],
            )?;
        }
    }
    let has_skipped = tx.query_row(
        "SELECT EXISTS(SELECT 1 FROM tasks WHERE skipped_at IS NOT NULL AND trashed_at IS NULL)",
        [],
        |r| r.get(0),
    )?;
    let mut task_query = tx.prepare("SELECT t.id,t.title,t.category_id,t.priority,t.scheduled_date,t.due_date,t.due_time,t.notes,t.created_at,t.completed_at,t.trashed_at,t.rescheduled_on,t.manual_order,t.series_id,t.origin_series_id,t.occurrence_on,t.skipped_at,s.rule,(SELECT count(*) FROM task_schedule_history h WHERE h.task_id=t.id AND h.automatic=1)
        FROM tasks t LEFT JOIN recurrence_series s ON s.id=t.series_id WHERE t.id IN visible_tasks ORDER BY t.manual_order,t.created_at DESC,t.id")?;
    let tasks = task_query
        .query_map([], |row| {
            Ok(Task {
                id: row.get(0)?,
                title: row.get(1)?,
                category_id: row.get(2)?,
                priority: row.get(3)?,
                scheduled_date: row.get(4)?,
                due_date: row.get(5)?,
                due_time: row.get(6)?,
                notes: row.get(7)?,
                created_at: row.get(8)?,
                completed_at: row.get(9)?,
                trashed_at: row.get(10)?,
                rescheduled_on: row.get(11)?,
                manual_order: row.get(12)?,
                series_id: row.get(13)?,
                origin_series_id: row.get(14)?,
                occurrence_on: row.get(15)?,
                skipped_at: row.get(16)?,
                recurrence: advanced::read_rule(row, 17)?,
                carry_count: row.get(18)?,
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let mut category_query =
        tx.prepare("SELECT id,name,color FROM categories ORDER BY name COLLATE NOCASE,id")?;
    let categories = category_query
        .query_map([], |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let schedule_history = if view.detail.is_none() && !view.all {
        Vec::new()
    } else {
        let filter = if view.all { "" } else { "WHERE task_id=?1" };
        let mut stmt = tx.prepare(&format!(
            "SELECT task_id,previous_date,next_date,changed_at,automatic
            FROM task_schedule_history {filter} ORDER BY id DESC"
        ))?;
        let details = view.detail.iter().filter(|_| !view.all);
        let history = stmt.query_map(rusqlite::params_from_iter(details), |row| {
            Ok(ScheduleChange {
                task_id: row.get(0)?,
                previous_date: row.get(1)?,
                next_date: row.get(2)?,
                changed_at: row.get(3)?,
                automatic: row.get(4)?,
            })
        })?;
        history.collect::<rusqlite::Result<_>>()?
    };
    let sort: Option<String> = tx
        .query_row(
            "SELECT value FROM app_settings WHERE key='task-sort'",
            [],
            |row| row.get(0),
        )
        .optional()?;
    let sort_mode = if sort.as_deref() == Some("manual") {
        SortMode::Manual
    } else {
        SortMode::Automatic
    };
    Ok(Board {
        tasks,
        categories,
        schedule_history,
        sort_mode,
        subtasks: advanced::subtasks(tx)?,
        statistics: if view.statistics {
            statistics::read(tx, today)?
        } else {
            statistics::summary(tx, today)?
        },
        has_more,
        has_skipped,
    })
}
