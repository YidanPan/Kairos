use super::*;

fn time(value: &str) -> NaiveDateTime {
    NaiveDateTime::parse_from_str(value, "%Y-%m-%d %H:%M:%S").unwrap()
}

fn create(id: &str) -> Action {
    Action::Create {
        id: id.into(),
        title: format!("Read {id}"),
    }
}

fn change(id: &str, change: Change) -> Action {
    Action::Edit {
        id: id.into(),
        change,
    }
}

fn category(id: &str, name: &str) -> Action {
    Action::SaveCategory {
        id: id.into(),
        name: name.into(),
        color: "#557788".into(),
    }
}

fn run(database: &mut Connection, action: Action) -> Board {
    board(database, Some(action), time("2026-11-21 10:00:00")).unwrap()
}

#[test]
fn quick_add_defaults_and_edits_survive_reopening() {
    let directory = tempfile::tempdir().unwrap();
    let mut database = storage::open(directory.path()).unwrap();
    let initial = run(&mut database, create("task"));
    assert_eq!(initial.tasks[0].priority, "medium");
    assert_eq!(
        initial.tasks[0].scheduled_date.as_deref(),
        Some("2026-11-21")
    );
    assert!(initial.tasks[0].due_date.is_none());
    assert!(initial.tasks[0].category_id.is_none());

    run(
        &mut database,
        change("task", Change::Title("读完课件".into())),
    );
    run(&mut database, change("task", Change::Notes("页 7".into())));
    run(
        &mut database,
        change("task", Change::Priority(Priority::High)),
    );
    run(
        &mut database,
        change("task", Change::ScheduledDate(Some("2026-11-22".into()))),
    );
    run(
        &mut database,
        change(
            "task",
            Change::Deadline(Deadline {
                date: Some("2026-11-24".into()),
                time: Some("15:20".into()),
            }),
        ),
    );
    drop(database);

    let mut database = storage::open(directory.path()).unwrap();
    let result = run(&mut database, create("task"));
    assert_eq!(result.tasks.len(), 1);
    let task = &result.tasks[0];
    assert_eq!(task.title, "读完课件");
    assert_eq!(task.notes, "页 7");
    assert_eq!(task.priority, "high");
    assert_eq!(task.scheduled_date.as_deref(), Some("2026-11-22"));
    assert_eq!(task.due_date.as_deref(), Some("2026-11-24"));
    assert_eq!(task.due_time.as_deref(), Some("15:20"));
}

#[test]
fn carry_forward_preserves_history_and_leaves_an_expired_schedule_intact() {
    let directory = tempfile::tempdir().unwrap();
    let mut database = storage::open(directory.path()).unwrap();
    run(&mut database, create("carry"));
    run(&mut database, create("late"));
    database.execute("UPDATE tasks SET scheduled_date='2026-11-20',due_date='2026-11-21',due_time=CASE id WHEN 'late' THEN '09:30' ELSE '10:30' END", []).unwrap();

    for _ in 0..2 {
        let result = board(&mut database, None, time("2026-11-21 10:00:00")).unwrap();
        let late = result.tasks.iter().find(|task| task.id == "late").unwrap();
        let carry = result.tasks.iter().find(|task| task.id == "carry").unwrap();
        assert_eq!(late.scheduled_date.as_deref(), Some("2026-11-20"));
        assert_eq!(carry.scheduled_date.as_deref(), Some("2026-11-21"));
        assert_eq!(carry.rescheduled_on.as_deref(), Some("2026-11-21"));
        assert_eq!(carry.due_date.as_deref(), Some("2026-11-21"));
        assert_eq!(result.schedule_history.len(), 1);
        assert_eq!(result.schedule_history[0].previous_date, "2026-11-20");
        assert!(result.schedule_history[0].automatic);
    }
}

#[test]
fn category_removal_can_move_or_unassign_existing_tasks() {
    let directory = tempfile::tempdir().unwrap();
    let mut database = storage::open(directory.path()).unwrap();
    run(&mut database, create("work"));
    run(&mut database, category("old", "Study"));
    run(&mut database, category("new", "Reading"));
    run(
        &mut database,
        change("work", Change::Category(Some("old".into()))),
    );

    let failed = Action::DeleteCategory {
        id: "old".into(),
        replacement: Some("missing".into()),
    };
    assert!(board(&mut database, Some(failed), time("2026-11-21 10:00:00")).is_err());
    let result = run(
        &mut database,
        Action::DeleteCategory {
            id: "old".into(),
            replacement: Some("new".into()),
        },
    );
    assert_eq!(result.tasks[0].category_id.as_deref(), Some("new"));
    assert_eq!(result.categories.len(), 1);
    let result = run(
        &mut database,
        Action::DeleteCategory {
            id: "new".into(),
            replacement: None,
        },
    );
    assert!(result.tasks[0].category_id.is_none());
    assert!(result.categories.is_empty());
}

#[test]
fn reordering_keeps_hidden_slots_and_new_tasks_at_the_top() {
    let directory = tempfile::tempdir().unwrap();
    let mut database = storage::open(directory.path()).unwrap();
    for id in ["old", "hidden", "new"] {
        run(&mut database, create(id));
    }
    run(
        &mut database,
        Action::SetSort {
            mode: SortMode::Manual,
        },
    );
    run(
        &mut database,
        Action::Reorder {
            ids: vec!["old".into(), "new".into()],
        },
    );
    let result = run(&mut database, create("first"));
    assert!(matches!(result.sort_mode, SortMode::Manual));
    assert_eq!(
        result
            .tasks
            .iter()
            .map(|task| task.id.as_str())
            .collect::<Vec<_>>(),
        ["first", "old", "hidden", "new"]
    );
}

#[test]
fn task_completion_is_idempotent_and_can_be_restored() {
    let directory = tempfile::tempdir().unwrap();
    let mut database = storage::open(directory.path()).unwrap();
    run(&mut database, create("task"));
    let complete = || Action::SetCompleted {
        id: "task".into(),
        completed: true,
    };
    let first = run(&mut database, complete());
    let second = run(&mut database, complete());
    assert!(first.tasks[0].completed_at.is_some());
    assert_eq!(first.tasks[0].completed_at, second.tasks[0].completed_at);
    let restored = run(
        &mut database,
        Action::SetCompleted {
            id: "task".into(),
            completed: false,
        },
    );
    assert!(restored.tasks[0].completed_at.is_none());
}

#[test]
fn active_snapshot_excludes_archives_and_fetches_details_and_pages_on_demand() {
    let folder = tempfile::tempdir().unwrap();
    let mut db = storage::open(folder.path()).unwrap();
    let now = time("2026-11-21 10:00:00");
    db.execute_batch("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<73)
      INSERT INTO tasks(id,title,completed_at) SELECT 'id-'||i,'Archive '||i,'2026-11-21T02:00:00Z' FROM n;
      INSERT INTO tasks(id,title,scheduled_date) VALUES ('active','A','2026-11-19');
      INSERT INTO subtasks(id,task_id,title,position) VALUES('s','id-1','Child',1);").unwrap();
    let mut view = View::default();
    let active = read_board(&mut db, None, now, &view).unwrap();
    assert_eq!(active.tasks.len(), 1);
    assert_eq!(active.tasks[0].carry_count, 1);
    assert!(active.schedule_history.is_empty() && active.subtasks.is_empty());
    view.detail = Some("active".into());
    view.archive = Some("completed".into());
    let first = read_board(&mut db, None, now, &view).unwrap();
    assert_eq!(first.schedule_history.len(), 1);
    assert_eq!(first.tasks.len(), 51);
    assert!(first.has_more);
    view.offset = 50;
    let next = read_board(&mut db, None, now, &view).unwrap();
    assert_eq!(next.tasks.len(), 24);
    assert!(!next.has_more);
    view.offset = 0;
    view.query = "ARCHIVE 73".into();
    assert_eq!(
        read_board(&mut db, None, now, &view).unwrap().tasks.len(),
        2
    );
}

#[test]
fn quick_entry_and_batch_planning_are_atomic_and_preserve_deadlines() {
    let folder = tempfile::tempdir().unwrap();
    let mut db = storage::open(folder.path()).unwrap();
    let now = time("2026-11-21 10:00:00");
    let add:Action=serde_json::from_str(r##"{"kind":"addTasks","items":[{"id":"a","title":"Read","scheduledDate":"2026-11-21","priority":"high","category":"Research","dueDate":"2026-11-22","dueTime":"12:00","recurrence":{"frequency":"days","interval":1,"weekdays":[],"monthDay":null,"endDate":null}},{"id":"b","title":"Write","priority":"low","category":"research"}]}"##).unwrap();
    let result = board(&mut db, Some(add), now).unwrap();
    assert_eq!(result.categories.len(), 1);
    assert_eq!(result.tasks.len(), 2);
    assert!(board(
        &mut db,
        Some(Action::PlanTasks {
            ids: vec!["a".into(), "missing".into()],
            date: Some("2026-11-22".into())
        }),
        now
    )
    .is_err());
    let before = board(&mut db, None, now).unwrap();
    assert_eq!(
        before.tasks[0].scheduled_date.as_deref(),
        Some("2026-11-21")
    );
    let result = board(
        &mut db,
        Some(Action::PlanTasks {
            ids: vec!["a".into(), "b".into()],
            date: Some("2026-11-23".into()),
        }),
        now,
    )
    .unwrap();
    assert_eq!(result.tasks[0].due_date.as_deref(), Some("2026-11-22"));
    assert_eq!(result.tasks[0].occurrence_on.as_deref(), Some("2026-11-21"));
    assert!(result
        .tasks
        .iter()
        .all(|t| t.scheduled_date.as_deref() == Some("2026-11-23")));
}

#[test]
fn large_idle_reminder_lookup_uses_the_partial_index() {
    let folder = tempfile::tempdir().unwrap();
    let db = storage::open(folder.path()).unwrap();
    db.execute_batch("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<6000)
      INSERT INTO tasks(id,title) SELECT 't'||i,'Task' FROM n;
      INSERT INTO reminder_batches(task_id,created_at,first_due_at,count,silent,dismissed,snoozed_for)
      SELECT id,rowid,rowid,1,1,1,CASE WHEN rowid%10=0 THEN rowid+300 END FROM tasks WHERE rowid>1000;").unwrap();
    let plan:String=db.query_row("EXPLAIN QUERY PLAN SELECT id FROM reminder_batches WHERE task_id='t1' AND snoozed_for<=5",[],|r|r.get(3)).unwrap();
    assert!(plan.contains("reminder_snooze_task"), "{plan}");
}

#[test]
fn typescript_contract_matches_rust() {
    use ts_rs::TS;
    let mut output =
        String::from("// Generated from Rust by typescript_contract_matches_rust. Do not edit.\n");
    for declaration in [
        Priority::decl(),
        SortMode::decl(),
        Scope::decl(),
        recurrence::Frequency::decl(),
        Rule::decl(),
        Task::decl(),
        Category::decl(),
        ScheduleChange::decl(),
        Subtask::decl(),
        statistics::Day::decl(),
        statistics::Statistics::decl(),
        Board::decl(),
        Deadline::decl(),
        Change::decl(),
        crate::reminders::Rule::decl(),
        crate::reminders::TaskPreferences::decl(),
        advanced::RepeatEdit::decl(),
        NewTask::decl(),
        TaskEdits::decl(),
        Action::decl(),
    ] {
        output.push_str("export ");
        output.push_str(&declaration.replace(" | { \"kind\":", " |\n  { \"kind\":"));
        output.push('\n');
    }
    output.push_str("export type SubtaskAction = Extract<TaskAction, {kind:'saveSubtask'|'setSubtaskCompleted'|'removeSubtask'|'moveSubtask'}>;\n");
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../src/taskContract.ts");
    if std::env::var_os("KAIROS_GENERATE_TYPES").is_some() {
        std::fs::write(&path, &output).unwrap();
    }
    assert_eq!(
        std::fs::read_to_string(path).unwrap().replace("\r\n", "\n"),
        output,
        "Regenerate src/taskContract.ts with KAIROS_GENERATE_TYPES=1"
    );
}
