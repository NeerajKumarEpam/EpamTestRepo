-- COD-17: keep exactly ONE statement in this file; the migration runner executes only the first statement.
CREATE TABLE IF NOT EXISTS task_labels (
  taskId INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  labelKey TEXT NOT NULL,
  PRIMARY KEY (taskId, labelKey)
);
