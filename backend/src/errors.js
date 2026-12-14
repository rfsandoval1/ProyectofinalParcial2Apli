// Errores conocidos: el middleware los convierte en respuestas seguras y uniformes.
export class AppError extends Error {
  constructor(message, status = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

export function errorHandler(error, req, res, next) {
  const status = error.status || 500;
  console.error(JSON.stringify({
    level: 'error', requestId: req.requestId, method: req.method,
    path: req.path, code: error.code || 'INTERNAL_ERROR', message: error.message
  }));
  res.status(status).json({
    error: { code: error.code || 'INTERNAL_ERROR', message: status === 500 ? 'Error interno del servidor' : error.message },
    requestId: req.requestId
  });
}
