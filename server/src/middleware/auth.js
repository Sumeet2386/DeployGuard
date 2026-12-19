import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from './errorHandler.js';

export function signToken(userId) {
  return jwt.sign({ sub: userId.toString() }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export async function protect(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return next(new AppError('Authentication required', 401));
    }

    const token = header.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication token missing', 401));
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user) {
      return next(new AppError('User account no longer exists', 401));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

