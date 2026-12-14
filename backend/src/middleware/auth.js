import jwt from 'jsonwebtoken';
import { AppError } from '../errors.js';

// Autenticación desacoplada: solo valida token y agrega la identidad al request.
export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return next(new AppError('Debes iniciar sesión', 401, 'UNAUTHENTICATED'));
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch { next(new AppError('Token inválido o vencido', 401, 'INVALID_TOKEN')); }
}
