const config = require('./src/config');
const { createApp } = require('./src/app');
const { closeDb } = require('./src/db');

const server = createApp().listen(config.port, () => {
  console.log(`Petty Cash & Liquidation System running at http://localhost:${config.port}`);
});

// Close the HTTP server and the SQLite handle cleanly (avoids stale -wal/-shm files).
function shutdown() {
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
