import React, { useEffect, useState } from 'react';

const API = 'http://localhost:3000/api';
const money = (value) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  // Los campos comienzan vacíos para no dejar una contraseña visible ni sugerida en pantalla.
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [message, setMessage] = useState('');

  // Centraliza las llamadas HTTP y adjunta el token cuando hay una sesión activa.
  async function request(path, options = {}) {
    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers }
    });
    const body = await response.json();
    if (!response.ok) throw new Error(`${body.error?.message || 'Error'}${body.requestId ? ` (traza ${body.requestId})` : ''}`);
    return body;
  }

  // Mantiene catálogo e historial sincronizados con lo que está guardado en el servidor.
  async function refresh() {
    try { setProducts(await request('/products')); setSales(await request('/sales')); }
    catch (error) { setMessage(error.message); }
  }
  useEffect(() => { if (token) refresh(); }, [token]);

  async function login(event) {
    event.preventDefault();
    try {
      const result = await request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
      localStorage.setItem('token', result.token);
      setToken(result.token);
      setMessage(`Sesión iniciada: ${result.user.email}`);
    } catch (error) { setMessage(error.message); }
  }

  // Envía una venta. El backend vuelve a validar stock dentro de la transacción.
  async function sell(product) {
    const quantity = Number(quantities[product.id] || 1);
    try {
      const result = await request('/sales', { method: 'POST', body: JSON.stringify({ items: [{ productId: product.id, quantity }] }) });
      setMessage(`Venta #${result.id} registrada por ${money(result.total)}`);
      await refresh();
    } catch (error) { setMessage(error.message); }
  }

  // Borrar token y datos de pantalla cierra la sesión también en este navegador.
  function logout() { localStorage.removeItem('token'); setToken(''); setProducts([]); setSales([]); setMessage('Sesión cerrada'); }

  return <main className="page">
    <header><div><h1>Tiendita</h1><p className="subtitle">Inventario y ventas</p></div>{token && <button className="secondary" onClick={logout}>Cerrar sesión</button>}</header>
    {message && <div className="notice" role="status">{message}</div>}
    {!token ? <section className="card login"><h2>Iniciar sesión</h2><form onSubmit={login}><label>Usuario<input type="text" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required /></label><label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label><button>Entrar</button></form></section> : <>
      <section className="section-heading"><div><p className="eyebrow">CATÁLOGO</p><h2>Productos disponibles</h2></div><button className="secondary" onClick={refresh}>Actualizar</button></section>
      <section className="products">{products.map((product) => <article className="card product" key={product.id}><div className="product-icon">{product.name === 'Teclado' ? '⌨️' : product.name === 'Mouse' ? '🖱️' : '🎧'}</div><h3>{product.name}</h3><p className="price">{money(product.price)}</p><p className="stock">Existencias: <b>{product.stock}</b></p><div className="buy"><input aria-label={`Cantidad de ${product.name}`} type="number" min="1" value={quantities[product.id] || 1} onChange={(e) => setQuantities({ ...quantities, [product.id]: e.target.value })} /><button disabled={product.stock < 1} onClick={() => sell(product)}>Registrar venta</button></div></article>)}</section>
      <section className="card history"><div className="section-heading"><div><p className="eyebrow">ACTIVIDAD</p><h2>Ventas recientes</h2></div></div>{sales.length ? <div className="table-wrap"><table><thead><tr><th>Venta</th><th>Fecha</th><th>Productos</th><th>Total</th></tr></thead><tbody>{sales.map((sale) => <tr key={sale.id}><td>#{sale.id}</td><td>{new Date(sale.created_at).toLocaleString('es-CO')}</td><td>{sale.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</td><td>{money(sale.total)}</td></tr>)}</tbody></table></div> : <p className="empty">Aún no hay ventas. Registra una desde el catálogo.</p>}</section>
    </>}
    <footer>Gracias por tu visita</footer>
  </main>;
}
