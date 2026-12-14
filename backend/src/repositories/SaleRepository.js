import { pool } from '../db.js';
import { AppError } from '../errors.js';

// SOLID-S / SOLID-I: concentra persistencia de ventas y no contiene reglas HTTP.
export class SaleRepository {
  async create({ userId, items, total }) {
    const client = await pool.connect();
    try {
      // ACID: una transacción serializable agrupa venta, detalles y actualización de stock.
      await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
      const sale = await client.query('INSERT INTO sales(user_id,total) VALUES($1,$2) RETURNING id, total, created_at', [userId, total]);
      for (const item of items) {
        const product = await client.query('SELECT id, stock FROM products WHERE id=$1 FOR UPDATE', [item.productId]);
        if (!product.rowCount) throw new AppError(`No existe el producto ${item.productId}`, 404, 'PRODUCT_NOT_FOUND');
        if (product.rows[0].stock < item.quantity) throw new AppError(`Stock insuficiente para el producto ${item.productId}`, 409, 'INSUFFICIENT_STOCK');
        await client.query('UPDATE products SET stock=stock-$1 WHERE id=$2', [item.quantity, item.productId]);
        await client.query('INSERT INTO sale_items(sale_id,product_id,quantity,unit_price) VALUES($1,$2,$3,$4)',
          [sale.rows[0].id, item.productId, item.quantity, item.unitPrice]);
      }
      await client.query('COMMIT'); // Durabilidad: PostgreSQL confirma todos los cambios juntos.
      return sale.rows[0];
    } catch (error) {
      await client.query('ROLLBACK'); // Atomicidad: cualquier fallo revierte todos los cambios.
      if (error.code === '40001') throw new AppError('Conflicto de concurrencia; intenta de nuevo', 409, 'TRANSACTION_CONFLICT');
      throw error;
    } finally { client.release(); }
  }

  async list() {
    const result = await pool.query(`SELECT s.id, s.total, s.created_at,
      COALESCE(json_agg(json_build_object('productId', i.product_id, 'name', p.name, 'quantity', i.quantity, 'unitPrice', i.unit_price))
      FILTER (WHERE i.id IS NOT NULL), '[]') AS items
      FROM sales s LEFT JOIN sale_items i ON i.sale_id=s.id LEFT JOIN products p ON p.id=i.product_id
      GROUP BY s.id ORDER BY s.created_at DESC LIMIT 30`);
    return result.rows;
  }
}
