import { getCloudflareContext } from '@opennextjs/cloudflare';

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<{ success: boolean; results?: T[] }>;
  all<T = Record<string, unknown>>(): Promise<{ success: boolean; results: T[] }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
}

let schemaInitialized = false;

export async function getCfEnv(): Promise<Record<string, unknown>> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    return (ctx?.env as Record<string, unknown>) || {};
  } catch {
    return {};
  }
}

export async function getEnvVar(name: string): Promise<string> {
  const fromProcess = process.env[name];
  if (fromProcess && fromProcess.trim()) return fromProcess.trim();
  const cfEnv = await getCfEnv();
  const fromCf = cfEnv[name];
  if (typeof fromCf === 'string' && fromCf.trim()) return fromCf.trim();
  return '';
}

export async function getD1Database(): Promise<D1DatabaseLike | null> {
  const cfEnv = await getCfEnv();
  const db = cfEnv.DB as D1DatabaseLike | undefined;
  if (!db || typeof db.prepare !== 'function') {
    return null;
  }

  if (!schemaInitialized) {
    try {
      await db.batch([
        db.prepare(`CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          avatar_url TEXT,
          password_hash TEXT,
          google_sub TEXT UNIQUE,
          created_at TEXT NOT NULL
        )`),
        db.prepare(`CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`),
        db.prepare(
          `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`
        ),
        db.prepare(`CREATE TABLE IF NOT EXISTS bp_records (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          sys INTEGER NOT NULL,
          dia INTEGER NOT NULL,
          pulse INTEGER NOT NULL,
          timestamp TEXT NOT NULL,
          tags TEXT NOT NULL DEFAULT '[]',
          note TEXT,
          source TEXT DEFAULT 'manual',
          profile_id TEXT NOT NULL DEFAULT 'default',
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`),
        db.prepare(
          `CREATE INDEX IF NOT EXISTS idx_bp_records_user_ts ON bp_records(user_id, timestamp DESC)`
        ),
        db.prepare(`CREATE TABLE IF NOT EXISTS user_settings (
          user_id TEXT PRIMARY KEY,
          settings_json TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`),
        db.prepare(`CREATE TABLE IF NOT EXISTS rate_limits (
          key TEXT PRIMARY KEY,
          count INTEGER NOT NULL,
          reset_at INTEGER NOT NULL
        )`),
      ]);
      // 針對既有的舊版 D1 資料表安全補齊 profile_id 欄位
      try {
        await db
          .prepare(`ALTER TABLE bp_records ADD COLUMN profile_id TEXT NOT NULL DEFAULT 'default'`)
          .run();
      } catch {
        // 欄位已存在時忽略
      }
      schemaInitialized = true;
    } catch (err) {
      console.error('[D1] schema init error:', err);
    }
  }

  return db;
}
