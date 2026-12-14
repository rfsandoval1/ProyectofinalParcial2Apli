# Tiendita

## Requerimientos del sistema

### Requerimientos funcionales

- **RF-01 — Autenticación:** el sistema debe permitir iniciar sesión con usuario y contraseña.
- **RF-02 — Protección de acceso:** el sistema debe rechazar las solicitudes a inventario y ventas que no tengan autenticación válida.
- **RF-03 — Consultar inventario:** el usuario autenticado debe poder ver los productos, sus precios y las existencias disponibles.
- **RF-04 — Registrar venta:** el usuario autenticado debe poder vender uno o más productos indicando sus cantidades.
- **RF-05 — Validar existencias:** el sistema debe impedir una venta si un producto no existe o no tiene stock suficiente.
- **RF-06 — Actualizar existencias:** al confirmar una venta, el sistema debe descontar del inventario las unidades vendidas.
- **RF-07 — Consultar historial:** el usuario autenticado debe poder consultar las ventas recientes, sus productos y el total.
- **RF-08 — Consultar estado y métricas:** el sistema debe exponer una ruta de salud y otra con métricas HTTP.

### Requerimientos no funcionales y técnicos

- **RNF-01 — Mantenibilidad:** separar interfaz, rutas, servicios y repositorios y documentar en el código la aplicación de SOLID.
- **RNF-02 — Integridad:** registrar una venta y actualizar inventario como una transacción ACID; ante un error, revertir los cambios.
- **RNF-03 — Seguridad:** almacenar contraseñas como hashes, usar token para proteger operaciones y no mostrar la contraseña en la interfaz.
- **RNF-04 — Manejo de errores:** devolver respuestas controladas para validaciones, falta de autenticación y errores de negocio.
- **RNF-05 — Observabilidad:** generar logs, métricas y un identificador de solicitud para correlacionar errores con los registros.
- **RNF-06 — Reproducibilidad:** levantar frontend, API y base de datos con Docker Compose.
- **RNF-07 — Persistencia:** conservar los datos de PostgreSQL en un volumen de Docker al reiniciar los servicios.

Tiendita es una aplicación pequeña para administrar productos y registrar ventas. Se construyó para cumplir estos requisitos y demostrar conceptos de arquitectura y transacciones.

## Funcionalidades incluidas

- Iniciar sesión y proteger las operaciones de inventario y ventas.
- Consultar productos y existencias.
- Registrar ventas de varios productos con validación de stock.
- Consultar historial de ventas.
- Consultar métricas HTTP y observar logs y trazas por identificador de solicitud.

## Tecnologías

- React + Vite: interfaz web.
- Node.js + Express: API REST.
- PostgreSQL: almacenamiento relacional y transacciones ACID.
- Grafana Alloy + Loki + Grafana: recolección, almacenamiento y consulta de logs.
- Docker Compose: ejecución reproducible de los servicios.

## Ejecución

Requisitos: Docker Desktop con Docker Compose.

```bash
docker compose up --build
```

Luego abre <http://localhost:5173> e inicia sesión con usuario `fernando` y contraseña `fernando123456`.

API: <http://localhost:3000/api/health>

Grafana: <http://localhost:3001>. En el primer inicio, ingresa con usuario y contraseña `admin`; Grafana solicitará cambiar la contraseña. La fuente de datos Loki se configura automáticamente.

Para consultar los logs del backend, abre **Explore** en Grafana, selecciona Loki y ejecuta:

```logql
{service="backend"} | json
```

Para filtrar por identificador de solicitud:

```logql
{service="backend"} | json | requestId="ID_DE_LA_SOLICITUD"
```

Alloy recoge los logs de Docker para `db`, `backend` y `frontend` mediante el socket de Docker. El socket da acceso a la API del motor Docker; usa esta configuración solo en un entorno local de confianza y no expongas el socket ni Grafana a Internet.

Para detener los contenedores: `docker compose down`. Para borrar también los datos persistidos: `docker compose down -v`.

## Estructura

```text
backend/src/
  app.js                 # configuración HTTP y composición de dependencias
  server.js              # arranque y cierre ordenado
  db.js                  # conexión y creación inicial del esquema
  errors.js              # errores de aplicación y traducción HTTP
  middleware/            # autenticación y observabilidad
  repositories/          # acceso a PostgreSQL
  services/              # reglas de negocio
  routes/                # endpoints HTTP
frontend/src/             # interfaz React
docker-compose.yml
```

## Dónde se aplican SOLID

- **S — Responsabilidad única:** `ProductRepository` solo consulta productos; `SaleService` solo coordina las reglas de venta; `auth.js` solo valida identidad. Los comentarios `SOLID-S` indican estos puntos.
- **O — Abierto/cerrado:** `SaleService` recibe una estrategia de cálculo de precios (`pricingPolicy`). Se puede agregar otra política implementando el mismo método sin modificar el servicio. Ver `SOLID-O`.
- **L — Sustitución de Liskov:** las políticas de precio cumplen el contrato `calculate(items)` y se pueden intercambiar sin cambiar el comportamiento esperado del servicio. Ver `SOLID-L`.
- **I — Segregación de interfaces:** los servicios reciben repositorios pequeños y específicos (`ProductRepository` y `SaleRepository`), no un objeto de persistencia gigante. Ver `SOLID-I`.
- **D — Inversión de dependencias:** la lógica de venta depende de los contratos de repositorio y política que recibe por constructor; `app.js` conecta las implementaciones concretas. Ver `SOLID-D`.

En JavaScript no hay interfaces nominales obligatorias: los contratos se documentan en comentarios y se validan por la forma de los objetos recibidos.

## ACID en la demostración

La operación `POST /api/sales` abre una transacción PostgreSQL en `SaleRepository`:

- **Atomicidad:** cabecera, detalles y descuento de stock confirman juntos; ante cualquier error se ejecuta `ROLLBACK`.
- **Consistencia:** cantidades positivas, existencia suficiente y claves foráneas mantienen las reglas del negocio.
- **Aislamiento:** `SERIALIZABLE` y bloqueo de filas (`FOR UPDATE`) evitan que dos ventas concurrentes consuman las mismas unidades. Si PostgreSQL detecta conflicto, la API devuelve error y no deja una venta parcial.
- **Durabilidad:** `COMMIT` confirma la operación y el volumen `postgres_data` conserva los datos al reiniciar los contenedores.

Para demostrar reversión: intenta vender más unidades que las disponibles y verifica que no se registra la venta ni cambia el stock. Para comprobar persistencia, reinicia con `docker compose restart` y consulta el historial.

## Excepciones y observabilidad

Los errores de validación, autenticación, no encontrado y conflictos usan clases específicas en `errors.js`; el middleware final responde JSON sin exponer detalles internos. Cada solicitud recibe `X-Request-Id`. Los logs JSON incluyen ese ID y duración; `GET /api/metrics` expone solicitudes, errores y latencia acumulada; el mismo ID permite seguir una solicitud desde el middleware hasta los logs de la operación.

## Rutas principales

- `POST /api/auth/login`
- `GET /api/products` (autenticada)
- `GET /api/sales` (autenticada)
- `POST /api/sales` (autenticada)
- `GET /api/metrics`
- `GET /api/health`
