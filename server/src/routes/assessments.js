import express from 'express';
import { z } from 'zod';
import { Project } from '../models/Project.js';
import { Assessment } from '../models/Assessment.js';
import { User } from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  fetchReleaseContext,
  getSampleReleaseContext,
  parseRepoIdentifier,
} from '../services/githubService.js';
import { evaluateReleaseRisk, simulateWhatIf } from '../services/riskEngine.js';
import { generateRiskExplanation } from '../services/aiExplainer.js';

const router = express.Router();

const analyzeSchema = z
  .object({
    projectId: z.string().trim().optional(),
    repoInput: z.string().trim().optional(),
    presetId: z.enum(['payment-hotfix-risky', 'safe-ui-release']).optional(),
    branch: z.string().trim().max(100).optional(),
    commitSha: z
      .string()
      .trim()
      .max(100)
      .optional()
      .refine(
        (val) => val === undefined || val === '' || /^[0-9a-fA-F]{7,40}$/.test(val),
        { message: 'commitSha must be 7 to 40 hexadecimal characters' }
      ),
    environment: z.enum(['development', 'staging', 'production']).default('production'),
    rollbackPlanProvided: z.boolean().default(false),
    rollbackNotes: z.string().trim().max(1000).default(''),
  })
  .refine((data) => Boolean(data.projectId || data.repoInput || data.presetId), {
    message: 'Provide a projectId, repoInput, or presetId to analyze',
  });

const simulateSchema = z.object({
  resolvedFindingIds: z.array(z.string()).default([]),
  environment: z.enum(['development', 'staging', 'production']).optional(),
});

router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.projectId) {
      filter.project = req.query.projectId;
    }

    const assessments = await Assessment.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('project', 'name repoFullName');

    return res.json({ success: true, data: { assessments } });
  } catch (err) {
    return next(err);
  }
});

router.post('/analyze', validate(analyzeSchema), async (req, res, next) => {
  try {
    const {
      projectId,
      repoInput,
      presetId,
      branch,
      commitSha,
      environment,
      rollbackPlanProvided,
      rollbackNotes,
    } = req.body;

    const user = await User.findById(req.user._id).select('+githubAccessToken');
    let project = null;

    if (projectId) {
      project = await Project.findOne({ _id: projectId, owner: req.user._id });
      if (!project) {
        return next(new AppError('Project not found', 404));
      }
    }

    let releaseContext;
    if (presetId) {
      releaseContext = getSampleReleaseContext(presetId);
    } else {
      const targetRepo = repoInput || project?.repoFullName;
      releaseContext = await fetchReleaseContext({
        repoInput: targetRepo,
        branch: branch || project?.defaultBranch || '',
        commitSha: commitSha || '',
        token: user?.githubAccessToken || '',
      });
    }

    if (!project) {
      const repoFullName = parseRepoIdentifier(releaseContext.repoFullName);
      project = await Project.findOne({ owner: req.user._id, repoFullName });
      if (!project) {
        project = await Project.create({
          owner: req.user._id,
          name: repoFullName.split('/')[1] || repoFullName,
          repoFullName,
          repoUrl: releaseContext.repoUrl,
          defaultBranch: releaseContext.branch,
          environment,
        });
      }
    }

    const previousAssessment = await Assessment.findOne({
      project: project._id,
      user: req.user._id,
    }).sort({ createdAt: -1 });

    const riskResult = evaluateReleaseRisk({
      files: releaseContext.files,
      stats: releaseContext.stats,
      workflowRuns: releaseContext.workflowRuns,
      environment,
      rollbackPlanProvided,
      rollbackNotes,
    });

    const aiResult = await generateRiskExplanation({
      repoFullName: releaseContext.repoFullName,
      environment,
      riskScore: riskResult.riskScore,
      decision: riskResult.decision,
      findings: riskResult.findings,
      impactedComponents: riskResult.impactedComponents,
    });

    const scoreDelta =
      previousAssessment !== null
        ? riskResult.riskScore - previousAssessment.riskScore
        : null;

    const assessment = await Assessment.create({
      project: project._id,
      user: req.user._id,
      repoFullName: releaseContext.repoFullName,
      branch: releaseContext.branch,
      commitSha: releaseContext.commitSha,
      commitMessage: releaseContext.commitMessage,
      environment,
      rollbackPlanProvided,
      rollbackNotes,
      dataSource: releaseContext.dataSource,
      rawScore: riskResult.rawScore,
      riskScore: riskResult.riskScore,
      scoreDelta,
      decision: riskResult.decision,
      impactedComponents: riskResult.impactedComponents,
      analyzers: riskResult.analyzers,
      findings: riskResult.findings,
      aiExplanation: aiResult.explanation,
      aiSource: aiResult.source,
      recommendations: riskResult.recommendations,
      changeStats: releaseContext.stats,
    });

    project.lastScore = riskResult.riskScore;
    project.lastDecision = riskResult.decision;
    project.lastScannedAt = assessment.createdAt;
    await project.save();

    return res.status(201).json({
      success: true,
      data: { assessment, project },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const assessment = await Assessment.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).populate('project', 'name repoFullName repoUrl');

    if (!assessment) {
      return next(new AppError('Assessment not found', 404));
    }

    return res.json({ success: true, data: { assessment } });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/simulate', validate(simulateSchema), async (req, res, next) => {
  try {
    const assessment = await Assessment.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!assessment) {
      return next(new AppError('Assessment not found', 404));
    }

    const simulation = simulateWhatIf(
      assessment.findings,
      req.body.resolvedFindingIds,
      req.body.environment || assessment.environment
    );

    return res.json({ success: true, data: { simulation } });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const assessment = await Assessment.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!assessment) {
      return next(new AppError('Assessment not found', 404));
    }

    return res.json({ success: true, data: { deletedId: assessment._id } });
  } catch (err) {
    return next(err);
  }
});

export default router;

