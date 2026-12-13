-- Undo 002: remove review ownership.
-- Note: migration 002 deleted old refresh tokens. Undo cannot bring them back.

DROP INDEX IF EXISTS idx_reviews_user_id;
ALTER TABLE reviews DROP COLUMN IF EXISTS user_id;
