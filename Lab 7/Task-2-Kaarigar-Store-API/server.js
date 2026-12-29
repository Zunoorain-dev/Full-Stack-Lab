import { openDatabase } from './src/db.js';
import { createApp } from './src/app.js';

const PORT = Number(process.env.PORT) || 4000;
const db = openDatabase();

const server = createApp(db).listen(PORT, () => {
  console.log(`Kaarigar Store API running on http://localhost:${PORT}`);
});

// close the database cleanly on Ctrl+C
process.on('SIGINT', () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
});
