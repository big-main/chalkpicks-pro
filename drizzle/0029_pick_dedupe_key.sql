-- Prevent duplicate published selections across scheduler and manual AI generation.
-- Nullable key keeps historical rows and nonstandard legacy inserts compatible.
ALTER TABLE picks
  ADD COLUMN dedupeKey VARCHAR(64) NULL,
  ADD UNIQUE KEY uq_picks_dedupe_key (dedupeKey);
