import { Pool } from "pg"

const useSsl = process.env.DATABASE_SSL === "true"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: useSsl
    ? {
        rejectUnauthorized: false
      }
    : undefined
})

export const initDb = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(254) UNIQUE NOT NULL,
        password_hash TEXT,
        google_id TEXT UNIQUE,
        name VARCHAR(100),
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS urls (
        id SERIAL PRIMARY KEY,
        original_url TEXT NOT NULL,
        short_code VARCHAR(32) UNIQUE NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS clicks (
        id SERIAL PRIMARY KEY,
        url_id INTEGER NOT NULL REFERENCES urls(id) ON DELETE CASCADE,
        ip_address TEXT,
        user_agent TEXT,
        referrer TEXT,
        clicked_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    // Reconcile a pre-existing users table (password/name optional for Google sign-in)
    await pool.query(`
      ALTER TABLE users ALTER COLUMN name DROP NOT NULL;
      ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id TEXT;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id);
    `);

    // Password reset support
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_hash TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_expires TIMESTAMP;
    `);

    // Email verification. When the column is first added, accounts that already exist
    // are treated as verified so they keep working; only new sign-ups need to confirm.
    const hasVerified = await pool.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'email_verified_at'`
    );
    if (hasVerified.rowCount === 0) {
      await pool.query(`
        ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMP;
        UPDATE users SET email_verified_at = COALESCE(created_at, NOW() AT TIME ZONE 'UTC');
      `);
    }
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_token_hash TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_expires TIMESTAMP;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_sent_at TIMESTAMP;
    `);

    // Link ownership (existing rows stay unowned and are hidden from every user)
    await pool.query(`
      ALTER TABLE urls ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
      CREATE INDEX IF NOT EXISTS idx_urls_user_id ON urls(user_id);
    `);

    // Link lifecycle: is_active = false means deleted; is_enabled is the owner's on/off
    // switch; expires_at (UTC wall-clock, like the other timestamps) ends redirects.
    await pool.query(`
      ALTER TABLE urls ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP;
      ALTER TABLE urls ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN NOT NULL DEFAULT TRUE;
    `);

    // Ensure all critical indexes exist for performance optimization
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_urls_short_code ON urls(short_code);
      CREATE INDEX IF NOT EXISTS idx_urls_short_code_active ON urls(short_code) WHERE is_active = true;
      CREATE INDEX IF NOT EXISTS idx_clicks_url_id ON clicks(url_id);
      CREATE INDEX IF NOT EXISTS idx_clicks_clicked_at ON clicks(clicked_at DESC);
      CREATE INDEX IF NOT EXISTS idx_clicks_url_id_clicked_at ON clicks(url_id, clicked_at DESC);
      CREATE SEQUENCE IF NOT EXISTS url_shortcode_seq START 1000000000;
    `);
    console.log("Database indexes verified/created successfully.");
  } catch (error) {
    console.error("Error creating database indexes:", error);
  }
};

export default pool