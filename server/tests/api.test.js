import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Project } from '../src/models/Project.js';
import { Assessment } from '../src/models/Assessment.js';

let mongoServer;
const app = createApp();

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
}, 60000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    Assessment.deleteMany({}),
  ]);
});

describe('DeployGuard API Integration', () => {
  it('returns health check status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('deployguard-api');
  });

  it('registers, logs in, validates input, creates project, analyzes release, and simulates what-if', async () => {
    // 1. Validation error on bad register payload
    const badReg = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'invalid-email',
      password: '123',
    });
    expect(badReg.status).toBe(400);
    expect(badReg.body.success).toBe(false);

    // 2. Register valid user
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Test Engineer',
      email: 'engineer@example.com',
      password: 'Password123!',
    });
    expect(regRes.status).toBe(201);
    const token = regRes.body.data.token;
    expect(token).toBeTruthy();

    // 3. Reject unauthenticated project access
    const unauthRes = await request(app).get('/api/projects');
    expect(unauthRes.status).toBe(401);

    // 4. Create project
    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Checkout Service',
        repoInput: 'https://github.com/acme-corp/checkout-service',
        environment: 'production',
      });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project._id;

    // 5. Run assessment using sample preset
    const scanRes = await request(app)
      .post('/api/assessments/analyze')
      .set('Authorization', `Bearer ${token}`)
      .send({
        projectId,
        presetId: 'payment-hotfix-risky',
        environment: 'production',
        rollbackPlanProvided: false,
      });
    expect(scanRes.status).toBe(201);
    const assessment = scanRes.body.data.assessment;
    expect(assessment.decision).toBe('Not Ready');
    expect(assessment.riskScore).toBeGreaterThanOrEqual(66);

    // 6. Simulate resolving critical findings
    const resolvedIds = assessment.findings.map((f) => f.id);
    const simRes = await request(app)
      .post(`/api/assessments/${assessment._id}/simulate`)
      .set('Authorization', `Bearer ${token}`)
      .send({ resolvedFindingIds: resolvedIds });
    expect(simRes.status).toBe(200);
    expect(simRes.body.data.simulation.simulatedDecision).toBe('Ready');
    expect(simRes.body.data.simulation.simulatedRiskScore).toBe(0);

    // 7. Verify assessment history persisted in MongoDB
    const histRes = await request(app)
      .get(`/api/assessments?projectId=${projectId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.assessments).toHaveLength(1);
  });
});

