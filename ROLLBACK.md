# DeployGuard — Rollback & Recovery Procedure

## 1. Application Rollback (Vercel)
1. Open the Vercel Dashboard → **Deployments**.
2. Locate the previous healthy production deployment.
3. Click **⋯ → Instant Rollback** to restore the prior build immediately.

## 2. Git Repository Rollback
```bash
git revert <bad_commit_sha>
git push origin main
```

## 3. Environment & Database Recovery
- Verify `MONGODB_URI` and `JWT_SECRET` in Vercel Environment Variables.
- If a schema change causes issues, restore from MongoDB Atlas automated snapshot or revert the model/route commit and redeploy.
