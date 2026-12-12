CREATE INDEX reminder_snooze_task ON reminder_batches(task_id,snoozed_for)
    WHERE snoozed_for IS NOT NULL;
CREATE INDEX active_schedule ON tasks(scheduled_date,id)
    WHERE completed_at IS NULL AND trashed_at IS NULL AND skipped_at IS NULL;
CREATE INDEX task_order_min ON tasks(manual_order);
CREATE INDEX completion_identity ON task_completions(task_key,completed_at);
CREATE INDEX completed_archive ON tasks(completed_at DESC,id) WHERE completed_at IS NOT NULL AND trashed_at IS NULL;
CREATE INDEX trash_archive ON tasks(trashed_at DESC,id) WHERE trashed_at IS NOT NULL;
CREATE INDEX skipped_archive ON tasks(skipped_at DESC,id) WHERE skipped_at IS NOT NULL AND trashed_at IS NULL;

-- A pre-009 merge could copy a purged event back as a second, linked row.
-- Retain the archived row but retire its count when the linked event was undone.
UPDATE task_completions AS old SET restored_at=(
    SELECT linked.restored_at FROM task_completions linked
    WHERE linked.task_id=old.task_key AND linked.completed_at=old.completed_at
      AND linked.restored_at IS NOT NULL LIMIT 1
) WHERE old.task_id IS NULL AND old.restored_at IS NULL AND EXISTS (
    SELECT 1 FROM task_completions linked
    WHERE linked.task_id=old.task_key AND linked.completed_at=old.completed_at
      AND linked.restored_at IS NOT NULL
);
