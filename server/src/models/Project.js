import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    repoFullName: {
      type: String,
      required: true,
      trim: true,
    },
    repoUrl: {
      type: String,
      required: true,
      trim: true,
    },
    defaultBranch: {
      type: String,
      default: 'main',
      trim: true,
    },
    environment: {
      type: String,
      enum: ['development', 'staging', 'production'],
      default: 'production',
    },
    lastScore: {
      type: Number,
      default: null,
    },
    lastDecision: {
      type: String,
      enum: ['Ready', 'Conditional', 'Not Ready', null],
      default: null,
    },
    lastScannedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

projectSchema.index({ owner: 1, repoFullName: 1 });

export const Project = mongoose.model('Project', projectSchema);

