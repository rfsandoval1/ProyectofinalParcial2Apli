// SOLID-O / SOLID-L: contrato intercambiable para calcular el valor de los artículos.
export class StandardPricingPolicy {
  calculate(items) { return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0); }
}
