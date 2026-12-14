import { randomUUID } from 'node:crypto';

const metrics = { requests: 0, errors: 0, totalResponseTimeMs: 0 };
export function observe(req, res, next) {
  req.requestId = req.headers['x-request-id'] || randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  const started = process.hrtime.bigint();
  metrics.requests += 1;
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
    metrics.totalResponseTimeMs += durationMs;
    if (res.statusCode >= 400) metrics.errors += 1;
    // El requestId funciona como traza para correlacionar cada paso en los logs.
    console.log(JSON.stringify({ level: 'info', requestId: req.requestId, method: req.method, path: req.path, status: res.statusCode, durationMs: Number(durationMs.toFixed(2)) }));
  });
  next();
}
export function metricsSnapshot() {
  return { ...metrics, averageResponseTimeMs: metrics.requests ? Number((metrics.totalResponseTimeMs / metrics.requests).toFixed(2)) : 0 };
}
