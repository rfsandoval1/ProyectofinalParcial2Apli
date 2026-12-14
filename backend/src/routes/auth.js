import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { AppError, asyncRoute } from '../errors.js';

export const authRouter = Router();
authRouter.post('/login', asyncRoute(async (req, res) => {
  // El frontend envía username; la columna se llama email por el esquema existente,
  // pero para esto guarda el nombre de usuario (por ejemplo, "fernando").
  const { username, password } = req.body || {};
  if (!username || !password) throw new AppError('Usuario y contraseña son obligatorios', 400, 'MISSING_CREDENTIALS');
  const result = await pool.query('SELECT id, email, password_hash FROM users WHERE email=$1', [username]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) throw new AppError('Credenciales incorrectas', 401, 'INVALID_CREDENTIALS');
  const token = jwt.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '2h' });
  res.json({ token, user: { id: user.id, email: user.email } });
}));
