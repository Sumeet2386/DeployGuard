import express from 'express';
import { z } from 'zod';
import { env, isGitHubOAuthConfigured } from '../config/env.js';
import { User } from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { decryptSecret, encryptSecret } from '../utils/crypto.js';
import {
  fetchRepositoryBranches,
  fetchUserRepositories,
} from '../services/githubService.js';

const router = express.Router();

const tokenSchema = z.object({
  token: z.string().trim().min(10, 'Personal access token appears too short').max(255),
});

const branchesQuerySchema = z.object({
  repo: z.string().trim().min(3, 'Repository is required'),
});

router.get('/status', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+githubAccessToken');
    return res.json({
      success: true,
      data: {
        oauthConfigured: isGitHubOAuthConfigured(),
        connected: Boolean(user?.githubAccessToken),
        githubUsername: user?.githubUsername || '',
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/auth', protect, (req, res, next) => {
  if (!isGitHubOAuthConfigured()) {
    return next(
      new AppError(
        'GitHub OAuth is not configured on the server. Use public repo URLs or save a Personal Access Token instead.',
        400
      )
    );
  }

  const state = req.user._id.toString();
  const params = new URLSearchParams({
    client_id: env.githubClientId,
    redirect_uri: env.githubCallbackUrl,
    scope: 'repo read:user',
    state,
  });

  return res.json({
    success: true,
    data: {
      authorizeUrl: `https://github.com/login/oauth/authorize?${params.toString()}`,
    },
  });
});

router.get('/callback', async (req, res, next) => {
  try {
    const { code, state } = req.query;
    if (!code || !state || !isGitHubOAuthConfigured()) {
      return res.redirect(`${env.clientUrl}/scan?github=error`);
    }

    const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: env.githubClientId,
        client_secret: env.githubClientSecret,
        code,
        redirect_uri: env.githubCallbackUrl,
      }),
    });

    const tokenData = await tokenResp.json();
    if (!tokenData.access_token) {
      return res.redirect(`${env.clientUrl}/scan?github=error`);
    }

    const userResp = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'DeployGuard-App',
      },
    });
    const ghUser = await userResp.json();

    await User.findByIdAndUpdate(state, {
      githubAccessToken: encryptSecret(tokenData.access_token),
      githubUsername: ghUser.login || '',
    });

    return res.redirect(`${env.clientUrl}/scan?github=connected`);
  } catch (err) {
    return next(err);
  }
});

router.post('/token', protect, validate(tokenSchema), async (req, res, next) => {
  try {
    const { token } = req.body;
    const ghResp = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'DeployGuard-App',
      },
    });

    if (!ghResp.ok) {
      return next(new AppError('GitHub rejected the provided Personal Access Token', 401));
    }

    const ghUser = await ghResp.json();
    await User.findByIdAndUpdate(req.user._id, {
      githubAccessToken: encryptSecret(token),
      githubUsername: ghUser.login || '',
    });

    return res.json({
      success: true,
      data: {
        connected: true,
        githubUsername: ghUser.login || '',
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/token', protect, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      githubAccessToken: '',
      githubUsername: '',
    });
    return res.json({ success: true, data: { connected: false } });
  } catch (err) {
    return next(err);
  }
});

router.get('/repos', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+githubAccessToken');
    const repos = await fetchUserRepositories(decryptSecret(user?.githubAccessToken || ''));
    return res.json({ success: true, data: { repos } });
  } catch (err) {
    return next(err);
  }
});

router.get('/branches', protect, validate(branchesQuerySchema, 'query'), async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+githubAccessToken');
    const branches = await fetchRepositoryBranches(
      req.query.repo,
      decryptSecret(user?.githubAccessToken || '')
    );
    return res.json({ success: true, data: { branches } });
  } catch (err) {
    return next(err);
  }
});

export default router;

