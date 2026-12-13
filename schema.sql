-- Soul Harvester — Cloudflare D1 Schema (bind as SOUL_DB)
-- Paste into Cloudflare Dashboard -> D1 -> soul-harvester-db -> Console and click Execute.

CREATE TABLE IF NOT EXISTS kv_store (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  expires_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_kv_store_expires
  ON kv_store(expires_at)
  WHERE expires_at IS NOT NULL;
