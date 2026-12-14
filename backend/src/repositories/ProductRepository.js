// SOLID-S / SOLID-I: este repositorio solo conoce la lectura del catálogo.
export class ProductRepository {
  constructor(db) { this.db = db; }
  async list() {
    const result = await this.db.query('SELECT id, name, price, stock FROM products ORDER BY id');
    return result.rows;
  }
}
