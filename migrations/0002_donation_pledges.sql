CREATE TABLE IF NOT EXISTS donation_pledges (
  id TEXT PRIMARY KEY,
  ref_code TEXT NOT NULL UNIQUE,
  donor_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  city TEXT,
  category TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 100),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'closed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_donation_pledges_created_at
  ON donation_pledges(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_donation_pledges_status
  ON donation_pledges(status, created_at DESC);
