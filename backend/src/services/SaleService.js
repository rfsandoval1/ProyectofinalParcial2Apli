import { AppError } from '../errors.js';

// SOLID-S: aquí viven las reglas de validación y coordinación de una venta.
// SOLID-D: el servicio depende de contratos inyectados, no crea la base de datos ni el repositorio.
export class SaleService {
  constructor(saleRepository, productRepository, pricingPolicy) {
    this.saleRepository = saleRepository;
    this.productRepository = productRepository;
    this.pricingPolicy = pricingPolicy;
  }
  async create(userId, rawItems) {
    // Primero se valida el formato del pedido para no abrir una transacción con datos inválidos.
    if (!Array.isArray(rawItems) || rawItems.length === 0) throw new AppError('Agrega al menos un producto', 400, 'INVALID_ITEMS');
    // Se consultan precios vigentes desde el servidor; el cliente nunca decide cuánto cuesta algo.
    const products = await this.productRepository.list();
    const byId = new Map(products.map((product) => [product.id, product]));
    const items = rawItems.map(({ productId, quantity }) => {
      const product = byId.get(Number(productId));
      if (!product) throw new AppError(`No existe el producto ${productId}`, 404, 'PRODUCT_NOT_FOUND');
      const amount = Number(quantity);
      if (!Number.isInteger(amount) || amount < 1) throw new AppError('La cantidad debe ser un entero positivo', 400, 'INVALID_QUANTITY');
      return { productId: product.id, quantity: amount, unitPrice: Number(product.price) };
    });
    // La política calcula el total; luego el repositorio persiste todo de manera transaccional.
    const total = this.pricingPolicy.calculate(items);
    return this.saleRepository.create({ userId, items, total });
  }
}
