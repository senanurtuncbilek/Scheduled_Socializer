import { Pool, QueryResult } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// PostgreSQL bağlantı havuzu
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'scheduled_socializer',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});


export async function testDatabaseConnection(): Promise<boolean> {
  try {
    const result = await pool.query('SELECT NOW()');
    return result.rows.length > 0;
  } catch (error) {
    console.error('Veritabanı bağlantı hatası:', error);
    return false;
  }
}

// Tables
export async function initializeDatabase(): Promise<void> {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS posts (
      id SERIAL PRIMARY KEY,
      content TEXT NOT NULL,
      excel_row_id INTEGER,
      scheduled_at TIMESTAMP NOT NULL,
      status TEXT DEFAULT 'PENDING',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Index oluştur (performans için)
    CREATE INDEX IF NOT EXISTS idx_posts_scheduled_at ON posts(scheduled_at);
    CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status);
  `;

  try {
    await pool.query(createTableQuery);
    console.log('Posts tablosu başarıyla oluşturuldu veya zaten mevcut.');
  } catch (error) {
    console.error('Tablo oluşturulurken hata oluştu:', error);
    throw error;
  }
}

// Genel sorgu fonksiyonu
export async function query(text: string, params?: any[]): Promise<QueryResult> {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('Sorgu çalıştırıldı', { text, duration, rows: result.rowCount });
    return result;
  } catch (error) {
    console.error('Sorgu hatası:', error);
    throw error;
  }
}


export async function closePool(): Promise<void> {
  await pool.end();
}

export { pool };



