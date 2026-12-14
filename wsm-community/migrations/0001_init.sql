-- ผู้สนใจ: ผู้ติดตาม / สปอนเซอร์ / ผู้เรียนรู้ / คอมมูนิตี้
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('follower','sponsor','learner','community')),
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  org TEXT,
  package TEXT,
  message TEXT,
  consent INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','closed')),
  ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_leads_type_created ON leads(type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_ip ON leads(ip_hash, created_at);

-- โพล: หนึ่งอุปกรณ์หนึ่งเสียง (เปลี่ยนใจได้)
CREATE TABLE IF NOT EXISTS poll_votes (
  poll_id TEXT NOT NULL,
  voter_hash TEXT NOT NULL,
  option_code TEXT NOT NULL,
  ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (poll_id, voter_hash)
);
CREATE INDEX IF NOT EXISTS idx_votes_option ON poll_votes(poll_id, option_code);
CREATE INDEX IF NOT EXISTS idx_votes_ip ON poll_votes(ip_hash, created_at);

-- กระดานความเห็น: ต้องผ่านการตรวจก่อนแสดง
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  tambon_code TEXT,
  kind TEXT NOT NULL DEFAULT 'opinion' CHECK (kind IN ('opinion','place')),
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_msg_status ON messages(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_msg_ip ON messages(ip_hash, created_at);
