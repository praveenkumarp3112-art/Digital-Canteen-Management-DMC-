import app from './app.js';
import { env } from './config/env.js';
import { pool, testConnection } from './config/db.js';

async function start() {
  try {
    await testConnection();
    console.log(`[db] Connected to MySQL database "${env.db.database}"`);
  } catch (err) {
    console.error('[db] Failed to connect to MySQL:', err.message);
    console.error('[db] Make sure MySQL is running and server/.env credentials are correct.');
    process.exit(1);
  }

  const server = app.listen(env.port, () => {
    console.log(`[api] Digital Canteen API running at http://localhost:${env.port}`);
  });

  const shutdown = (signal) => {
    console.log(`\n[api] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
