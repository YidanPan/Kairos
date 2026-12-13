//! Short-lived Undo is intentionally separate from restoring a historical completion.
use super::{advanced, db_error, BoardResult};
use rusqlite::{params, OptionalExtension, Transaction};
use std::time::Instant;

#[derive(Default)]
pub struct Slot(pub std::sync::Mutex<Option<Completion>>);

pub struct Completion {
    id: String,
    stamp: String,
    successor: Option<String>,
    created: Instant,
}

const TOO_LATE: &str = "Task changed. Restore it from Completed.";

impl Completion {
    pub(super) fn complete(
        tx: &Transaction<'_>,
        id: String,
        today: chrono::NaiveDate,
    ) -> BoardResult<Option<Self>> {
        let active:bool=tx.query_row("SELECT EXISTS(SELECT 1 FROM tasks WHERE id=?1 AND completed_at IS NULL AND trashed_at IS NULL AND skipped_at IS NULL)",[&id],|row|row.get(0)).map_err(db_error)?;
        if !active {
            return Ok(None);
        }
        advanced::set_completed(tx, &id, true, today)?;
        // The unique active occurrence index ensures that this is the successor just generated.
        let (stamp, successor) = tx
            .query_row(
                "SELECT t.completed_at,n.id FROM tasks t
            LEFT JOIN tasks n ON n.series_id=t.series_id AND n.completed_at IS NULL
            AND n.trashed_at IS NULL AND n.skipped_at IS NULL WHERE t.id=?1",
                [&id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .map_err(db_error)?;
        Ok(Some(Self {
            id,
            stamp,
            successor,
            created: Instant::now(),
        }))
    }

    pub(super) fn undo(
        &self,
        tx: &Transaction<'_>,
        id: &str,
        today: chrono::NaiveDate,
    ) -> BoardResult<()> {
        if self.id != id || self.created.elapsed().as_secs() > 15 {
            return Err(TOO_LATE.into());
        }
        let stamp: Option<String> = tx
            .query_row(
                "SELECT completed_at FROM tasks WHERE id=?1 AND completed_at IS NOT NULL
            AND trashed_at IS NULL AND skipped_at IS NULL",
                [id],
                |row| row.get(0),
            )
            .optional()
            .map_err(db_error)?;
        if stamp.as_deref() != Some(&self.stamp) {
            return Err(TOO_LATE.into());
        }
        // Any other successful board mutation invalidates the slot. A native notification
        // can still act outside the board queue, so reject delivered or completed successors.
        if let Some(next) = &self.successor {
            let removed=tx.execute("DELETE FROM tasks WHERE id=?1 AND series_id=(SELECT series_id FROM tasks WHERE id=?2)
                AND completed_at IS NULL AND skipped_at IS NULL AND trashed_at IS NULL AND scheduled_date>=?3
                AND NOT EXISTS (SELECT 1 FROM reminder_batches WHERE task_id=?1)
                AND NOT EXISTS (SELECT 1 FROM task_schedule_history WHERE task_id=?1)",
                params![next,id,today.to_string()]).map_err(db_error)?;
            if removed != 1 {
                return Err(TOO_LATE.into());
            }
        }
        tx.execute(
            "UPDATE subtasks SET completed_at=NULL WHERE task_id=?1 AND completed_at=?2",
            params![id, self.stamp],
        )
        .map_err(db_error)?;
        advanced::set_completed(tx, id, false, today)
    }
}
