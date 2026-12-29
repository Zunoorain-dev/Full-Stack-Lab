import { createApp } from './src/app.js';

const PORT = Number(process.env.PORT) || 5000;

createApp().listen(PORT, () => {
  console.log(`Student Management API running on http://localhost:${PORT}`);
  console.log('Storage: in-memory (data resets on restart)');
});
