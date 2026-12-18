-- D1 batch transactions cannot inspect affected rows before commit. Any
-- stale conditional write inserts a failing row, rolling back the batch.
CREATE TABLE version_guard (stale INTEGER NOT NULL CONSTRAINT lifetask_stale_version CHECK (stale = 0));
