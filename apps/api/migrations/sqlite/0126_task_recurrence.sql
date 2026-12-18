ALTER TABLE tasks ADD COLUMN recurrence_parent_id VARCHAR(36);
ALTER TABLE tasks ADD COLUMN recurrence_day INTEGER;
CREATE UNIQUE INDEX tasks_recurrence_parent ON tasks (recurrence_parent_id);
