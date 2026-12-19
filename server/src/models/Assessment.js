import mongoose from 'mongoose';

const findingSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    category: {
      type: String,
      enum: ['code', 'tests', 'dependencies', 'config', 'migrations', 'rollback'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: true,
    },
    title: { type: String, required: true },
    description: { type: String, required: true },
    points: { type: Number, required: true, min: 0 },
    affectedFiles: [{ type: String }],
    recommendation: { type: String, required: true },
  },
  { _id: false }
);

const analyzerSummarySchema = new mongoose.Schema(
  {
    category: { type: String, required: true },
    label: { type: String, required: true },
    status: { type: String, enum: ['pass', 'warn', 'fail'], required: true },
    scoreContribution: { type: Number, required: true },
    summary: { type: String, required: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const assessmentSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    repoFullName: { type: String, required: true },
    branch: { type: String, required: true },
    commitSha: { type: String, required: true },
    commitMessage: { type: String, default: '' },
    environment: {
      type: String,
      enum: ['development', 'staging', 'production'],
      required: true,
    },
    rollbackPlanProvided: { type: Boolean, default: false },
    rollbackNotes: { type: String, default: '' },
    dataSource: {
      type: String,
      enum: ['github'],
      default: 'github',
    },
    rawScore: { type: Number, required: true, min: 0 },
    riskScore: { type: Number, required: true, min: 0, max: 100 },
    scoreDelta: { type: Number, default: null },
    decision: {
      type: String,
      enum: ['Ready', 'Conditional', 'Not Ready'],
      required: true,
    },
    impactedComponents: [{ type: String }],
    analyzers: [analyzerSummarySchema],
    findings: [findingSchema],
    aiExplanation: { type: String, required: true },
    aiSource: { type: String, enum: ['openai', 'deterministic'], default: 'deterministic' },
    recommendations: [{ type: String }],
    changeStats: {
      filesChanged: { type: Number, default: 0 },
      additions: { type: Number, default: 0 },
      deletions: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

assessmentSchema.index({ user: 1, project: 1, createdAt: -1 });

export const Assessment = mongoose.model('Assessment', assessmentSchema);

