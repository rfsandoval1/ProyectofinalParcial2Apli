import express from 'express';
import cors from 'cors';
import { pool } from './db.js';
import { errorHandler, asyncRoute } from './errors.js';
import { requireAuth } from './middleware/auth.js';
import { observe, metricsSnapshot } from './middleware/observability.js';
import { authRouter } from './routes/auth.js';
import { ProductRepository } from './repositories/ProductRepository.js';
import { SaleRepository } from './repositories/SaleRepository.js';
import { StandardPricingPolicy } from './services/PricingPolicy.js';
import { SaleService } from './services/SaleService.js';

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());
app.use(observe);
app.get('/api/health', asyncRoute(async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok' });
}));
app.get('/api/metrics', (req, res) => res.json(metricsSnapshot()));
app.use('/api/auth', authRouter);

// SOLID-D: el punto de composición conecta adaptadores concretos con el servicio.
const products = new ProductRepository(pool);
const sales = new SaleRepository();
const saleService = new SaleService(sales, products, new StandardPricingPolicy());

app.get('/api/products', requireAuth, asyncRoute(async (req, res) => res.json(await products.list())));
app.get('/api/sales', requireAuth, asyncRoute(async (req, res) => res.json(await sales.list())));
app.post('/api/sales', requireAuth, asyncRoute(async (req, res) => {
  const sale = await saleService.create(Number(req.user.sub), req.body?.items);
  res.status(201).json(sale);
}));
app.use((req, res, next) => next(Object.assign(new Error('Ruta no encontrada'), { status: 404, code: 'ROUTE_NOT_FOUND' })));
app.use(errorHandler);
export default app;
