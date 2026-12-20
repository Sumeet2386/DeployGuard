import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Project } from '../src/models/Project.js';
import { Assessment } from '../src/models/Assessment.js';

let mongoServer;
const app = createApp();
const originalFetch = globalThis.fetch;

function mockGitHubApi() {
  globalThis.fetch = vi.fn(async (url) => {
    const u = String(url);
    if (u.endsWith('/repos/acme-corp/checkout-service')) {
      return new Response(
        JSON.stringify({
          html_url: 'https://github.com/acme-corp/checkout-service',
          default_branch: 'main',
        }),
        { status: 200 }
      );
    }
    if (u.includes('/commits?')) {
      return new Response(JSON.stringify([{ sha: '9f4a2c1d8b7e6f5a4c3d2e1f0a9b8c7d6e5f4a3b' }]), {
        status: 200,
      });
    }
    if (u.includes('/commits/9f4a2c1d8b7e6f5a4c3d2e1f0a9b8c7d6e5f4a3b')) {
      return new Response(
        JSON.stringify({
          sha: '9f4a2c1d8b7e6f5a4c3d2e1f0a9b8c7d6e5f4a3b',
          commit: { message: 'feat(payments): update webhook & schema' },
          stats: { additions: 180, deletions: 40 },
          files: [
            {
              filename: 'src/payments/stripeWebhook.js',
              status: 'modified',
              additions: 120,
              deletions: 30,
              changes: 150,
            },
            {
              filename: 'db/migrations/001_billing.sql',
              status: 'added',
              additions: 60,
              deletions: 10,
              changes: 70,
              patch: '+ ALTER TABLE invoices ADD COLUMN ledger_status VARCHAR(32) NOT NULL;',
            },
          ],
        }),
        { status: 200 }
      );
    }
    if (u.includes('/actions/runs')) {
      return new Response(
        JSON.stringify({
          workflow_runs: [
            {
              name: 'CI / Tests',
              status: 'completed',
              conclusion: 'failure',
              created_at: new Date().toISOString(),
            },
          ],
        }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
  });
}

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
  await Promise.all([User.deleteMany({}), Project.deleteMany({}), Assessment.deleteMany({})]);
  mockGitHubApi();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('DeployGuard API Integration', () => {
  it('returns health check status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('deployguard-api');
  });

  it('deletes project and its assessments when project is deleted', async () => {
    // Register and login User A
    const regA = await request(app).post('/api/auth/register').send({
      name: 'Engineer A',
      email: 'a@example.com',
      password: 'Password123!',
    });
    expect(regA.status).toBe(201);

    const loginA = await request(app).post('/api/auth/login').send({
      email: 'a@example.com',
      password: 'Password123!',
    });
    const tokenA = loginA.body.data.token;
    expect(tokenA).toBeTruthy();

    // Create project
    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Checkout Service',
        repoInput: 'https://github.com/acme-corp/checkout-service',
        environment: 'production',
      });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project._id;

    // Create an assessment for this project
    const scanRes = await request(app)
      .post('/api/assessments/analyze')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        projectId,
        environment: 'production',
        rollbackPlanProvided: false,
        githubToken: 'ghp_test_private_repo_token_12345',
      });
    expect(scanRes.status).toBe(201);
    const assessmentId = scanRes.body.data.assessment._id;

    // Delete the project
    const deleteRes = await request(app).delete(`/api/projects/${projectId}`).set('Authorization', `Bearer ${tokenA}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.deletedId).toBe(projectId);

    // Verify project and its assessment are deleted from MongoDB
    const deletedProject = await Project.findById(projectId);
    expect(deletedProject).toBeNull();

    const deletedAssessment = await Assessment.findById(assessmentId);
    expect(deletedAssessment).toBeNull();
  });

  it('requires authentication, stores assessments per logged-in user, and isolates user data', async () => {
    // 1. Validation error on bad register payload
    const badReg = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'invalid-email',
      password: '123',
    });
    expect(badReg.status).toBe(400);

    // 2. Register User A (must not auto-login; requires explicit login)
    const regA = await request(app).post('/api/auth/register').send({
      name: 'Engineer A',
      email: 'a@example.com',
      password: 'Password123!',
    });
    expect(regA.status).toBe(201);
    expect(regA.body.data.token).toBeUndefined();

    const loginA = await request(app).post('/api/auth/login').send({
      email: 'a@example.com',
      password: 'Password123!',
    });
    expect(loginA.status).toBe(200);
    const tokenA = loginA.body.data.token;
    expect(tokenA).toBeTruthy();

    // 3. Reject unauthenticated scan & project access
    expect((await request(app).get('/api/projects')).status).toBe(401);
    expect(
      (await request(app).post('/api/assessments/analyze').send({ repoInput: 'acme-corp/checkout-service' }))
        .status
    ).toBe(401);

    // 4. User A creates project and runs GitHub release scan
    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Checkout Service',
        repoInput: 'https://github.com/acme-corp/checkout-service',
        environment: 'production',
      });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project._id;

    const scanRes = await request(app)
      .post('/api/assessments/analyze')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        projectId,
        environment: 'production',
        rollbackPlanProvided: false,
        githubToken: 'ghp_test_private_repo_token_12345',
      });
    expect(scanRes.status).toBe(201);
    const assessment = scanRes.body.data.assessment;
    expect(assessment.decision).toBe('Not Ready');
    expect(assessment.riskScore).toBeGreaterThanOrEqual(66);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/repos/acme-corp/checkout-service'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer ghp_test_private_repo_token_12345',
        }),
      })
    );

    // 5. Document rollback plan on the assessment and verify real score recalculation
    const rollbackRes = await request(app)
      .patch(`/api/assessments/${assessment._id}/rollback`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ rollbackNotes: 'Revert commit and run down-migration 001_down.sql' });
    expect(rollbackRes.status).toBe(200);
    expect(rollbackRes.body.data.assessment.rollbackPlanProvided).toBe(true);
    expect(rollbackRes.body.data.assessment.riskScore).toBeLessThan(assessment.riskScore);

    // 6. Register & login User B and verify strict per-user isolation
    const regB = await request(app).post('/api/auth/register').send({
      name: 'Engineer B',
      email: 'b@example.com',
      password: 'Password123!',
    });
    expect(regB.status).toBe(201);
    const loginB = await request(app).post('/api/auth/login').send({
      email: 'b@example.com',
      password: 'Password123!',
    });
    const tokenB = loginB.body.data.token;

    const projectsB = await request(app).get('/api/projects').set('Authorization', `Bearer ${tokenB}`);
    expect(projectsB.body.data.projects).toHaveLength(0);

    const assessmentsB = await request(app)
      .get('/api/assessments')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(assessmentsB.body.data.assessments).toHaveLength(0);

    const crossRead = await request(app)
      .get(`/api/assessments/${assessment._id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossRead.status).toBe(404);
  });
});
