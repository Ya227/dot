import pool from "./database";

export class AuthSessionModel {
  static async create(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await pool.query("DELETE FROM auth_sessions WHERE expires_at <= CURRENT_TIMESTAMP");
    await pool.query(
      `INSERT INTO auth_sessions (user_id, refresh_token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt],
    );
  }

  static async revoke(tokenHash: string): Promise<void> {
    await pool.query("DELETE FROM auth_sessions WHERE refresh_token_hash = $1", [tokenHash]);
  }

  static async rotate(
    currentTokenHash: string,
    nextTokenHash: string,
    expiresAt: Date,
  ): Promise<string | undefined> {
    const result = await pool.query<{ user_id: string }>(
      `UPDATE auth_sessions
       SET refresh_token_hash = $2, expires_at = $3, updated_at = CURRENT_TIMESTAMP
       WHERE refresh_token_hash = $1 AND expires_at > CURRENT_TIMESTAMP
       RETURNING user_id`,
      [currentTokenHash, nextTokenHash, expiresAt],
    );
    return result.rows[0]?.user_id;
  }
}
