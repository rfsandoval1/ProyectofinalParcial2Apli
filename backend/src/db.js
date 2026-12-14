import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Pool } = pg;
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Inicialización idempotente: permite recrear la aplicación manteniendo los datos del volumen.
export async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY, name TEXT NOT NULL, price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
      stock INTEGER NOT NULL CHECK (stock >= 0)
    );
    CREATE TABLE IF NOT EXISTS sales (
      id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
      total NUMERIC(12,2) NOT NULL CHECK (total >= 0), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS sale_items (
      id SERIAL PRIMARY KEY, sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id), quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0)
    );
  `);
  const email = process.env.DEMO_EMAIL || 'fernando';
  // Solo guardamos el hash: la contraseña original nunca se almacena en la base de datos.
  const passwordHash = await bcrypt.hash(process.env.DEMO_PASSWORD || 'fernando123456', 10);
  // Si ya existía la cuenta, la convertimos a la cuenta actual incluso con volumen persistente.
  await pool.query(`UPDATE users SET email=$1, password_hash=$2
    WHERE email='demo@tienda.local' AND NOT EXISTS (SELECT 1 FROM users WHERE email=$1)`, [email, passwordHash]);
  await pool.query('INSERT INTO users(email, password_hash) VALUES($1,$2) ON CONFLICT(email) DO NOTHING', [email, passwordHash]);
  const count = await pool.query('SELECT COUNT(*)::int AS count FROM products');
  if (count.rows[0].count === 0) {
    await pool.query('INSERT INTO products(name, price, stock) VALUES ($1,$2,$3),($4,$5,$6),($7,$8,$9)',
      ['Teclado', 85, 8, 'Mouse', 45, 12, 'Audífonos', 12, 5]);
  }
}
