import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    githubUsername: {
      type: String,
      default: '',
      trim: true,
    },
    githubAccessToken: {
      type: String,
      default: '',
      select: false,
    },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);

