import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { protect, signToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    githubUsername: user.githubUsername || '',
    hasGithubToken: Boolean(user.githubAccessToken),
  };
}

router.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      return next(new AppError('An account with this email already exists', 409));
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });
    const token = signToken(user._id);

    return res.status(201).json({
      success: true,
      data: { token, user: formatUser(user) },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash +githubAccessToken');
    if (!user) {
      return next(new AppError('Invalid email or password', 401));
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return next(new AppError('Invalid email or password', 401));
    }

    const token = signToken(user._id);
    return res.json({
      success: true,
      data: { token, user: formatUser(user) },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/demo', async (_req, res, next) => {
  try {
    const demoEmail = 'demo@deployguard.dev';
    let user = await User.findOne({ email: demoEmail }).select('+githubAccessToken');
    if (!user) {
      const passwordHash = await bcrypt.hash('DemoPass123!', 10);
      user = await User.create({
        name: 'Demo Release Engineer',
        email: demoEmail,
        passwordHash,
      });
    }

    const token = signToken(user._id);
    return res.json({
      success: true,
      data: { token, user: formatUser(user) },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+githubAccessToken');
    return res.json({
      success: true,
      data: { user: formatUser(user) },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;

