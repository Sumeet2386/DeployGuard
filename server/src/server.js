import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`DeployGuard API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start DeployGuard API:', err.message);
    process.exit(1);
  }
}

startServer();

