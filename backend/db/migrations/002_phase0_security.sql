-- Phase 0: review ownership
-- Reviews previously had no owner, so anyone could edit or delete any review.

ALTER TABLE reviews ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON reviews (user_id);

-- Refresh tokens are now stored as SHA-256 hashes. Old plaintext rows can never
-- match again, so clear them; affected sessions simply log in again.
DELETE FROM refresh_tokens;
