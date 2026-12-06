INSERT INTO categories (id, name, color) VALUES ('updater-category', 'Updater category', '#777777');
INSERT INTO tasks (id, title, category_id) VALUES ('updater-task', 'Updater fixture', 'updater-category');
INSERT INTO subtasks (id, task_id, title, position) VALUES ('updater-subtask', 'updater-task', 'Updater subtask', 0);
INSERT INTO task_completions (task_id, completed_at) VALUES ('updater-task', '2026-01-01T12:00:00Z');
INSERT INTO task_alert_preferences (task_id, overrides, allow_during_dnd, rules) VALUES ('updater-task', 1, 0, '[]');
INSERT INTO app_settings (key, value) VALUES ('updater-fixture', 'keep');
INSERT INTO app_settings (key, value) VALUES ('daily-greeting', '{"date":"2026-01-01","text":"中文 Kairos QA"}');
