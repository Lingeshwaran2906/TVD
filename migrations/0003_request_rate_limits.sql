-- Shared fixed-window rate limits for public pledge submissions and admin login.
-- The key is an HMAC of scope + client IP; raw IP addresses are not stored.
CREATE TABLE IF NOT EXISTS request_rate_limits (
  rate_key TEXT PRIMARY KEY,
  window_started_at INTEGER NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_request_rate_limits_window
  ON request_rate_limits(window_started_at);
