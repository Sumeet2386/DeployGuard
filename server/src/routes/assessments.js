import express from 'express';
import { z } from 'zod';
import { Project } from '../models/Project.js';
import { Assessment } from '../models/Assessment.js';
import { User } from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { decryptSecret } from '../utils/crypto.js';
import {
  fetchReleaseContext,
  parseRepoIdentifier,
} from '../services/githubService.js';
import { evaluateReleaseRisk, computeWeightedScore, getDecisionFromScore } from '../services/riskEngine.js';
import { generateRiskExplanation } from '../services/aiExplainer.js';

const router = express.Router();

const analyzeSchema = z
  .object({
    projectId: z.string().trim().optional(),
    repoInput: z.string().trim().optional(),
    branch: z.string().trim().max(100).optional(),
    githubToken: z.string().trim().max(255).optional(),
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
  .refine((data) => Boolean(data.projectId || data.repoInput), {
    message: 'Provide a projectId or repoInput to analyze',
  });

const rollbackUpdateSchema = z.object({
  rollbackNotes: z
    .string()
    .trim()
    .min(5, 'Please document at least 5 characters of rollback instructions')
    .max(1000),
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
      branch,
      githubToken,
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

    const targetRepo = repoInput || project?.repoFullName;
    const effectiveToken = githubToken || decryptSecret(user?.githubAccessToken || '');
    const releaseContext = await fetchReleaseContext({
      repoInput: targetRepo,
      branch: branch || project?.defaultBranch || '',
      commitSha: commitSha || '',
      token: effectiveToken,
    });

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

    const effectiveRollbackProvided =
      rollbackPlanProvided || Boolean(releaseContext.detectedRunbook);
    const effectiveRollbackNotes =
      rollbackNotes ||
      (releaseContext.detectedRunbook
        ? `Repository runbook detected: ${releaseContext.detectedRunbook}`
        : '');

    const riskResult = evaluateReleaseRisk({
      files: releaseContext.files,
      stats: releaseContext.stats,
      workflowRuns: releaseContext.workflowRuns,
      environment,
      rollbackPlanProvided: effectiveRollbackProvided,
      rollbackNotes: effectiveRollbackNotes,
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
      rollbackPlanProvided: effectiveRollbackProvided,
      rollbackNotes: effectiveRollbackNotes,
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

router.patch('/:id/rollback', validate(rollbackUpdateSchema), async (req, res, next) => {
  try {
    const assessment = await Assessment.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!assessment) {
      return next(new AppError('Assessment not found', 404));
    }

    const { rollbackNotes } = req.body;
    const remainingFindings = assessment.findings.filter((f) => f.category !== 'rollback');
    const rawScore = remainingFindings.reduce((sum, f) => sum + f.points, 0);
    const riskScore = computeWeightedScore(rawScore, assessment.environment);
    const decision = getDecisionFromScore(riskScore);

    const updatedAnalyzers = assessment.analyzers.map((a) =>
      a.category === 'rollback'
        ? {
            ...a.toObject(),
            status: 'pass',
            scoreContribution: 0,
            summary: 'Rollback plan confirmed with recovery notes.',
            details: { rollbackPlanProvided: true, hasNotes: true },
          }
        : a
    );

    const recommendations = Array.from(new Set(remainingFindings.map((f) => f.recommendation)));
    const aiResult = await generateRiskExplanation({
      repoFullName: assessment.repoFullName,
      environment: assessment.environment,
      riskScore,
      decision,
      findings: remainingFindings,
      impactedComponents: assessment.impactedComponents,
    });

    assessment.rollbackPlanProvided = true;
    assessment.rollbackNotes = rollbackNotes;
    assessment.findings = remainingFindings;
    assessment.analyzers = updatedAnalyzers;
    assessment.rawScore = rawScore;
    assessment.riskScore = riskScore;
    assessment.decision = decision;
    assessment.recommendations = recommendations;
    assessment.aiExplanation = aiResult.explanation;
    assessment.aiSource = aiResult.source;
    await assessment.save();

    await Project.findByIdAndUpdate(assessment.project, {
      lastScore: riskScore,
      lastDecision: decision,
    });

    return res.json({ success: true, data: { assessment } });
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

