import express from 'express';
import { z } from 'zod';
import { Project } from '../models/Project.js';
import { Assessment } from '../models/Assessment.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { parseRepoIdentifier } from '../services/githubService.js';

const router = express.Router();

const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(100),
  repoInput: z.string().trim().min(3, 'Repository URL or owner/repo is required'),
  defaultBranch: z.string().trim().min(1).max(80).default('main'),
  environment: z.enum(['development', 'staging', 'production']).default('production'),
});

router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const projects = await Project.find({ owner: req.user._id }).sort({ updatedAt: -1 });
    return res.json({ success: true, data: { projects } });
  } catch (err) {
    return next(err);
  }
});

router.post('/', validate(createProjectSchema), async (req, res, next) => {
  try {
    const { name, repoInput, defaultBranch, environment } = req.body;
    const repoFullName = parseRepoIdentifier(repoInput);
    const repoUrl = `https://github.com/${repoFullName}`;

    const project = await Project.create({
      owner: req.user._id,
      name,
      repoFullName,
      repoUrl,
      defaultBranch,
      environment,
    });

    return res.status(201).json({ success: true, data: { project } });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, owner: req.user._id });
    if (!project) {
      return next(new AppError('Project not found', 404));
    }

    const assessments = await Assessment.find({ project: project._id })
      .sort({ createdAt: -1 })
      .limit(20);

    return res.json({ success: true, data: { project, assessments } });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const project = await Project.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!project) {
      return next(new AppError('Project not found', 404));
    }

    await Assessment.deleteMany({ project: project._id });
    return res.json({ success: true, data: { deletedId: project._id } });
  } catch (err) {
    return next(err);
  }
});

export default router;

