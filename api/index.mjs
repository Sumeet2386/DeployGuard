import { createApp } from '../server/src/app.js';
import { connectDB } from '../server/src/config/db.js';

const app = createApp();

export default async function handler(req, res) {
  if (req.url !== '/api/health') {
    try {
      await connectDB();
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: {
          message: 'Database connection failed. Check MONGODB_URI and Atlas Network Access (0.0.0.0/0).',
          details: err.message,
        },
      });
    }
  }
  return app(req, res);
}
