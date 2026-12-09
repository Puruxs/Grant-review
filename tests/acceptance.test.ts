import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../apps/api/src/app.js';
import { createDatabaseContext, type DatabaseContext } from '../apps/api/src/db/database.js';
import { seedIfEmpty } from '../apps/api/src/db/seed.js';

describe('Cross-Module Acceptance Suite (Seeded Demo Dataset)', () => {
  let db: DatabaseContext;
  let app: ReturnType<typeof createApp>;
  let elenaToken: string;
  let priyaToken: string;
  let hannahToken: string;

  beforeAll(async () => {
    db = await createDatabaseContext({ inMemory: true });
    const seeded = await seedIfEmpty(db.prisma);
    expect(seeded).toBe(true);

    app = createApp({
      prisma: db.prisma,
      jwtSecret: 'acceptance-secret-key',
      webOrigin: 'http://localhost:5173',
    });

    elenaToken = (
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'elena@foundation.org', password: 'GrantOfficer2026!' })
    ).body.token;

    priyaToken = (
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'priya@reviewers.org', password: 'Reviewer2026!' })
    ).body.token;

    hannahToken = (
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'hannah@reviewers.org', password: 'Reviewer2026!' })
    ).body.token;
  });

  afterAll(async () => {
    await db.close();
  });

  it('seeds realistic multi-round portfolio, active limits, ready-for-decision, and overdue alerts', async () => {
    const dash = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${elenaToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.headlines.openApplications).toBe(9);
    expect(dash.body.headlines.overdueApplications).toBe(2);
    expect(dash.body.headlines.readyForDecision).toBe(2);
    expect(Number(dash.body.headlines.amountRequestedThisMonth)).toBeGreaterThan(100000);
    expect(dash.body.decidedPerWeek).toHaveLength(8);

    const priyaMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${priyaToken}`);
    expect(priyaMe.body.user.activeAssignments).toBe(5);

    const alerts = await request(app)
      .get('/api/alerts')
      .set('Authorization', `Bearer ${elenaToken}`);
    expect(alerts.status).toBe(200);
    expect(alerts.body.activeCount).toBe(3);

    // Seeded ready-for-decision app (Eastside Literacy & Tech Lab) can transition to Decided
    const apps = await request(app)
      .get('/api/applications?search=Eastside')
      .set('Authorization', `Bearer ${elenaToken}`);
    expect(apps.body.total).toBe(1);
    const eastsideId = apps.body.items[0].id;

    const decideRes = await request(app)
      .post(`/api/applications/${eastsideId}/status`)
      .set('Authorization', `Bearer ${elenaToken}`)
      .send({
        status: 'Decided',
        decisionOutcome: 'Approved',
        decisionNotes: 'Committee sign-off complete.',
      });
    expect(decideRes.status).toBe(200);
    expect(decideRes.body.application.status).toBe('Decided');

    // Archived seeded app is hidden by default and visible with archived=only
    const hiddenArch = await request(app)
      .get('/api/applications?search=Oldtown')
      .set('Authorization', `Bearer ${elenaToken}`);
    expect(hiddenArch.body.total).toBe(0);

    const shownArch = await request(app)
      .get('/api/applications?search=Oldtown&archived=only')
      .set('Authorization', `Bearer ${elenaToken}`);
    expect(shownArch.body.total).toBe(1);

    // Hannah cannot access unassigned apps
    const lakeshore = (
      await request(app)
        .get('/api/applications?search=Lakeshore')
        .set('Authorization', `Bearer ${elenaToken}`)
    ).body.items[0];
    const hannahForbidden = await request(app)
      .get(`/api/applications/${lakeshore.id}`)
      .set('Authorization', `Bearer ${hannahToken}`);
    expect(hannahForbidden.status).toBe(403);
  });
});
