import app from './app.js';
import { initializeDatabase, pool } from './db.js';

const port = Number(process.env.PORT || 3000);
await initializeDatabase();
const server = app.listen(port, () => console.log(JSON.stringify({ level: 'info', event: 'server_started', port })));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => { await pool.end(); process.exit(0); }));
}
