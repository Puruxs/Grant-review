import { Prisma, type PrismaClient } from '@prisma/client';
import { hashPassword } from '../middleware/auth.js';
import { formatPrismaDecimal } from '../modules/applications/applications.service.js';
import { recordApplicationEvent } from '../modules/events/events.service.js';

function addDaysIso(baseDate: string, days: number): string {
  const [y, m, d] = baseDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export async function seedIfEmpty(
  prisma: PrismaClient,
  today = new Date().toISOString().slice(0, 10)
): Promise<boolean> {
  const userCount = await prisma.user.count();
  if (userCount > 0) {
    return false;
  }

  await prisma.$transaction(async (tx) => {
    const officerHash = hashPassword('GrantOfficer2026!');
    const reviewerHash = hashPassword('Reviewer2026!');

    const elena = await tx.user.create({
      data: {
        name: 'Elena Vance',
        email: 'elena@foundation.org',
        passwordHash: officerHash,
        role: 'program_officer',
      },
    });
    const marcus = await tx.user.create({
      data: {
        name: 'Marcus Sterling',
        email: 'marcus@foundation.org',
        passwordHash: officerHash,
        role: 'program_officer',
      },
    });

    const priya = await tx.user.create({
      data: {
        name: 'Dr. Priya Nair',
        email: 'priya@reviewers.org',
        passwordHash: reviewerHash,
        role: 'reviewer',
      },
    });
    const julian = await tx.user.create({
      data: {
        name: 'Julian Mercer',
        email: 'julian@reviewers.org',
        passwordHash: reviewerHash,
        role: 'reviewer',
      },
    });
    const sofia = await tx.user.create({
      data: {
        name: 'Sofia Alverez',
        email: 'sofia@reviewers.org',
        passwordHash: reviewerHash,
        role: 'reviewer',
      },
    });
    const david = await tx.user.create({
      data: {
        name: 'David Kim',
        email: 'david@reviewers.org',
        passwordHash: reviewerHash,
        role: 'reviewer',
      },
    });
    const hannah = await tx.user.create({
      data: {
        name: 'Hannah Okafor',
        email: 'hannah@reviewers.org',
        passwordHash: reviewerHash,
        role: 'reviewer',
      },
    });

    const roundCommunity = await tx.fundingRound.create({
      data: { name: 'Winter 2026 Community Resilience' },
    });
    const roundYouth = await tx.fundingRound.create({
      data: { name: 'Winter 2026 Youth & Education' },
    });
    const roundClimate = await tx.fundingRound.create({
      data: { name: 'Autumn 2026 Climate & Energy' },
    });

    async function createSeedApp(cfg: {
      org: string;
      email: string;
      roundId: number;
      roundName: string;
      amount: string;
      submissionDate: string;
      ownerId: number;
      status: string;
      decisionOutcome?: string;
      decisionNotes?: string;
      decidedAt?: Date;
      archivedAt?: Date;
    }) {
      const app = await tx.application.create({
        data: {
          applicantOrganization: cfg.org,
          contactEmail: cfg.email,
          fundingRoundId: cfg.roundId,
          amountRequested: new Prisma.Decimal(cfg.amount),
          submissionDate: new Date(`${cfg.submissionDate}T00:00:00.000Z`),
          ownerId: cfg.ownerId,
          status: cfg.status,
          decisionOutcome: cfg.decisionOutcome ?? null,
          decisionNotes: cfg.decisionNotes ?? null,
          decidedAt: cfg.decidedAt ?? null,
          archivedAt: cfg.archivedAt ?? null,
        },
      });
      await recordApplicationEvent(tx, {
        applicationId: app.id,
        actorId: cfg.ownerId,
        eventType: 'created',
        summary: `Application created for ${cfg.org} ($${formatPrismaDecimal(app.amountRequested)} in ${cfg.roundName})`,
      });
      return app;
    }

    // 4 Decided apps across the last 8 weeks
    const decidedSpecs = [
      {
        org: 'Harborview Solar Cooperative',
        email: 'grants@harborviewsolar.org',
        roundId: roundClimate.id,
        roundName: roundClimate.name,
        amount: '75000.00',
        submissionDate: addDaysIso(today, -58),
        ownerId: elena.id,
        decisionOutcome: 'Approved',
        decisionNotes: 'Strong community ownership model and clear kWh cost reduction targets.',
        decidedAt: new Date(`${addDaysIso(today, -45)}T15:30:00.000Z`),
        reviews: [
          { rev: priya, imp: 5, feas: 4, bud: 5, text: 'Compelling neighborhood solar microgrid plan with solid matching funds.' },
          { rev: julian, imp: 5, feas: 5, bud: 4, text: 'Site permits already secured; execution risk is unusually low.' },
          { rev: sofia, imp: 4, feas: 4, bud: 4, text: 'Budget allocates 82% directly to hardware and local apprentice wages.' },
        ],
      },
      {
        org: 'Riverbend Watershed Alliance',
        email: 'director@riverbendwater.org',
        roundId: roundClimate.id,
        roundName: roundClimate.name,
        amount: '48500.50',
        submissionDate: addDaysIso(today, -48),
        ownerId: marcus.id,
        decisionOutcome: 'Approved',
        decisionNotes: 'Unanimous recommendation for riparian restoration corridor.',
        decidedAt: new Date(`${addDaysIso(today, -30)}T11:20:00.000Z`),
        reviews: [
          { rev: julian, imp: 5, feas: 4, bud: 4, text: 'Measurable runoff reduction backed by municipal hydrology data.' },
          { rev: david, imp: 4, feas: 5, bud: 5, text: 'Realistic two-season planting schedule and conservative contingency.' },
          { rev: hannah, imp: 5, feas: 4, bud: 4, text: 'Strong volunteer retention history across three counties.' },
        ],
      },
      {
        org: 'Northside Urban Forestry Guild',
        email: 'hello@northsideforestry.org',
        roundId: roundClimate.id,
        roundName: roundClimate.name,
        amount: '31250.00',
        submissionDate: addDaysIso(today, -36),
        ownerId: elena.id,
        decisionOutcome: 'Declined',
        decisionNotes: 'Maintenance plan after year one lacks dedicated funding.',
        decidedAt: new Date(`${addDaysIso(today, -16)}T14:00:00.000Z`),
        reviews: [
          { rev: priya, imp: 4, feas: 2, bud: 3, text: 'Great heat-island targeting, but watering logistics are under-resourced.' },
          { rev: sofia, imp: 3, feas: 2, bud: 2, text: 'Equipment line items exceed regional benchmarks by ~35%.' },
          { rev: david, imp: 4, feas: 3, bud: 2, text: 'Needs municipal co-sign before capital outlay.' },
        ],
      },
      {
        org: 'Metro Civic Transit Riders Union',
        email: 'grants@metrotransitunion.org',
        roundId: roundCommunity.id,
        roundName: roundCommunity.name,
        amount: '26400.25',
        submissionDate: addDaysIso(today, -24),
        ownerId: marcus.id,
        decisionOutcome: 'Waitlisted',
        decisionNotes: 'High merit; revisit if supplementary pool opens in January.',
        decidedAt: new Date(`${addDaysIso(today, -4)}T10:15:00.000Z`),
        reviews: [
          { rev: julian, imp: 4, feas: 4, bud: 4, text: 'Clear accessibility audit scope for 14 underserved bus corridors.' },
          { rev: hannah, imp: 5, feas: 4, bud: 3, text: 'Strong coalition; consulting fees slightly high relative to field stipends.' },
          { rev: david, imp: 4, feas: 4, bud: 4, text: 'Well-defined deliverables and quarterly milestones.' },
        ],
      },
    ];

    for (const spec of decidedSpecs) {
      const app = await createSeedApp({
        org: spec.org,
        email: spec.email,
        roundId: spec.roundId,
        roundName: spec.roundName,
        amount: spec.amount,
        submissionDate: spec.submissionDate,
        ownerId: spec.ownerId,
        status: 'Decided',
        decisionOutcome: spec.decisionOutcome,
        decisionNotes: spec.decisionNotes,
        decidedAt: spec.decidedAt,
      });
      const dueStr = addDaysIso(spec.submissionDate, 14);
      for (const item of spec.reviews) {
        await tx.assignment.create({
          data: {
            applicationId: app.id,
            reviewerId: item.rev.id,
            assignedById: spec.ownerId,
            dueDate: new Date(`${dueStr}T00:00:00.000Z`),
          },
        });
        await tx.review.create({
          data: {
            applicationId: app.id,
            reviewerId: item.rev.id,
            impactScore: item.imp,
            feasibilityScore: item.feas,
            budgetScore: item.bud,
            comments: item.text,
            status: 'completed',
            completedAt: spec.decidedAt,
          },
        });
        await recordApplicationEvent(tx, {
          applicationId: app.id,
          actorId: spec.ownerId,
          eventType: 'reviewer_assigned',
          summary: `Assigned ${item.rev.name} for review (due ${dueStr})`,
        });
        await recordApplicationEvent(tx, {
          applicationId: app.id,
          actorId: item.rev.id,
          eventType: 'review_completed',
          summary: `${item.rev.name} completed review (Impact ${item.imp}/5, Feasibility ${item.feas}/5, Budget ${item.bud}/5)`,
        });
      }
      await recordApplicationEvent(tx, {
        applicationId: app.id,
        actorId: spec.ownerId,
        eventType: 'status_changed',
        summary: `Status changed from Under Review to Decided (${spec.decisionOutcome})`,
        metadata: { oldStatus: 'Under Review', newStatus: 'Decided', decisionOutcome: spec.decisionOutcome },
      });
    }

    // 2 Ready-for-Decision Under Review apps (3 completed reviews each)
    const ready1 = await createSeedApp({
      org: 'Eastside Literacy & Tech Lab',
      email: 'programs@eastsidelit.org',
      roundId: roundYouth.id,
      roundName: roundYouth.name,
      amount: '42500.75',
      submissionDate: `${today.slice(0, 7)}-02`,
      ownerId: elena.id,
      status: 'Under Review',
    });
    for (const [rev, imp, feas, bud, text] of [
      [julian, 5, 5, 4, 'Proven after-school curriculum with 91% attendance retention across 4 schools.'],
      [sofia, 5, 4, 5, 'Lean staffing budget; refurbished hardware quote is very cost-effective.'],
      [hannah, 4, 5, 5, 'Strong parent engagement metrics and realistic teacher training hours.'],
    ] as const) {
      await tx.assignment.create({
        data: {
          applicationId: ready1.id,
          reviewerId: rev.id,
          assignedById: elena.id,
          dueDate: new Date(`${addDaysIso(today, 5)}T00:00:00.000Z`),
        },
      });
      await tx.review.create({
        data: {
          applicationId: ready1.id,
          reviewerId: rev.id,
          impactScore: imp,
          feasibilityScore: feas,
          budgetScore: bud,
          comments: text,
          status: 'completed',
          completedAt: new Date(`${addDaysIso(today, -1)}T16:00:00.000Z`),
        },
      });
      await recordApplicationEvent(tx, {
        applicationId: ready1.id,
        actorId: rev.id,
        eventType: 'review_completed',
        summary: `${rev.name} completed review (Impact ${imp}/5, Feasibility ${feas}/5, Budget ${bud}/5)`,
      });
    }
    await recordApplicationEvent(tx, {
      applicationId: ready1.id,
      actorId: elena.id,
      eventType: 'comment',
      summary: 'All three independent reviews are in — ready for Thursday funding committee sign-off.',
    });

    const ready2 = await createSeedApp({
      org: 'Cascade Youth Robotics Hub',
      email: 'funding@cascaderobotics.org',
      roundId: roundYouth.id,
      roundName: roundYouth.name,
      amount: '19800.00',
      submissionDate: `${today.slice(0, 7)}-03`,
      ownerId: marcus.id,
      status: 'Under Review',
    });
    for (const [rev, imp, feas, bud, text] of [
      [david, 4, 4, 5, 'Excellent Title I outreach plan with clear mentor-to-student ratios.'],
      [hannah, 5, 4, 4, 'Strong partner commitments from two community colleges.'],
      [priya, 4, 5, 4, 'Facility access is already contracted; low operational risk.'],
    ] as const) {
      await tx.assignment.create({
        data: {
          applicationId: ready2.id,
          reviewerId: rev.id,
          assignedById: marcus.id,
          dueDate: new Date(`${addDaysIso(today, 6)}T00:00:00.000Z`),
        },
      });
      await tx.review.create({
        data: {
          applicationId: ready2.id,
          reviewerId: rev.id,
          impactScore: imp,
          feasibilityScore: feas,
          budgetScore: bud,
          comments: text,
          status: 'completed',
          completedAt: new Date(`${addDaysIso(today, -2)}T12:00:00.000Z`),
        },
      });
    }

    // 2 Overdue Under Review apps (also give Priya 2 of her 5 active assignments)
    const overdue1 = await createSeedApp({
      org: 'Beacon Mutual Aid Pantry Network',
      email: 'ops@beaconpantry.org',
      roundId: roundCommunity.id,
      roundName: roundCommunity.name,
      amount: '36000.00',
      submissionDate: addDaysIso(today, -18),
      ownerId: elena.id,
      status: 'Under Review',
    });
    await tx.assignment.createMany({
      data: [
        { applicationId: overdue1.id, reviewerId: priya.id, assignedById: elena.id, dueDate: new Date(`${addDaysIso(today, -3)}T00:00:00.000Z`) },
        { applicationId: overdue1.id, reviewerId: julian.id, assignedById: elena.id, dueDate: new Date(`${addDaysIso(today, -2)}T00:00:00.000Z`) },
        { applicationId: overdue1.id, reviewerId: david.id, assignedById: elena.id, dueDate: new Date(`${addDaysIso(today, 4)}T00:00:00.000Z`) },
      ],
    });
    await tx.review.create({
      data: {
        applicationId: overdue1.id,
        reviewerId: david.id,
        impactScore: 5,
        feasibilityScore: 4,
        budgetScore: 4,
        comments: 'Cold-chain refrigeration expansion addresses an urgent gap across three zip codes.',
        status: 'completed',
        completedAt: new Date(`${addDaysIso(today, -1)}T09:00:00.000Z`),
      },
    });
    await tx.conflictOfInterest.create({
      data: {
        applicationId: overdue1.id,
        reviewerId: sofia.id,
        reason: 'Serves as an unpaid advisory board member for Beacon Pantry.',
      },
    });
    await recordApplicationEvent(tx, {
      applicationId: overdue1.id,
      actorId: sofia.id,
      eventType: 'conflict_declared',
      summary: 'Sofia Alverez declared a conflict of interest: "Serves as an unpaid advisory board member for Beacon Pantry."',
    });

    const overdue2 = await createSeedApp({
      org: 'Cedar Valley Mobile Health Clinic',
      email: 'grants@cedarhealth.org',
      roundId: roundCommunity.id,
      roundName: roundCommunity.name,
      amount: '64250.50',
      submissionDate: addDaysIso(today, -15),
      ownerId: elena.id,
      status: 'Under Review',
    });
    await tx.assignment.createMany({
      data: [
        { applicationId: overdue2.id, reviewerId: priya.id, assignedById: elena.id, dueDate: new Date(`${addDaysIso(today, -1)}T00:00:00.000Z`) },
        { applicationId: overdue2.id, reviewerId: sofia.id, assignedById: elena.id, dueDate: new Date(`${addDaysIso(today, 5)}T00:00:00.000Z`) },
        { applicationId: overdue2.id, reviewerId: david.id, assignedById: elena.id, dueDate: new Date(`${addDaysIso(today, 4)}T00:00:00.000Z`) },
      ],
    });
    await tx.review.create({
      data: {
        applicationId: overdue2.id,
        reviewerId: david.id,
        impactScore: 4,
        feasibilityScore: 3,
        budgetScore: 4,
        comments: 'Initial draft: strong rural coverage, checking nurse practitioner staffing assumptions.',
        status: 'draft',
      },
    });

    // 3 Assigned apps (brings Priya to 5/5 active!)
    const assigned1 = await createSeedApp({
      org: 'Silverline Senior Digital Inclusion',
      email: 'connect@silverlineseniors.org',
      roundId: roundCommunity.id,
      roundName: roundCommunity.name,
      amount: '18500.00',
      submissionDate: `${today.slice(0, 7)}-01`,
      ownerId: marcus.id,
      status: 'Assigned',
    });
    await tx.assignment.createMany({
      data: [
        { applicationId: assigned1.id, reviewerId: priya.id, assignedById: marcus.id, dueDate: new Date(`${addDaysIso(today, 7)}T00:00:00.000Z`) },
        { applicationId: assigned1.id, reviewerId: julian.id, assignedById: marcus.id, dueDate: new Date(`${addDaysIso(today, 7)}T00:00:00.000Z`) },
      ],
    });

    const assigned2 = await createSeedApp({
      org: 'Oakridge Bilingual Childcare Co-op',
      email: 'board@oakridgecoop.org',
      roundId: roundYouth.id,
      roundName: roundYouth.name,
      amount: '29500.00',
      submissionDate: `${today.slice(0, 7)}-04`,
      ownerId: elena.id,
      status: 'Assigned',
    });
    await tx.assignment.createMany({
      data: [
        { applicationId: assigned2.id, reviewerId: priya.id, assignedById: elena.id, dueDate: new Date(`${addDaysIso(today, 9)}T00:00:00.000Z`) },
        { applicationId: assigned2.id, reviewerId: david.id, assignedById: elena.id, dueDate: new Date(`${addDaysIso(today, 9)}T00:00:00.000Z`) },
      ],
    });

    const assigned3 = await createSeedApp({
      org: 'Southport Apprenticeship Foundry',
      email: 'grants@southportfoundry.org',
      roundId: roundYouth.id,
      roundName: roundYouth.name,
      amount: '52000.00',
      submissionDate: `${today.slice(0, 7)}-05`,
      ownerId: marcus.id,
      status: 'Assigned',
    });
    await tx.assignment.create({
      data: {
        applicationId: assigned3.id,
        reviewerId: priya.id,
        assignedById: marcus.id,
        dueDate: new Date(`${addDaysIso(today, 10)}T00:00:00.000Z`),
      },
    });

    // 2 Submitted apps
    await createSeedApp({
      org: 'Lakeshore Community Compost Works',
      email: 'team@lakeshorecompost.org',
      roundId: roundCommunity.id,
      roundName: roundCommunity.name,
      amount: '14750.25',
      submissionDate: `${today.slice(0, 7)}-06`,
      ownerId: elena.id,
      status: 'Submitted',
    });
    await createSeedApp({
      org: 'OpenStage Youth Theater Collective',
      email: 'apply@openstagetheater.org',
      roundId: roundYouth.id,
      roundName: roundYouth.name,
      amount: '22100.50',
      submissionDate: `${today.slice(0, 7)}-07`,
      ownerId: marcus.id,
      status: 'Submitted',
    });

    // 1 Archived app with preserved review history
    const archivedApp = await createSeedApp({
      org: 'Oldtown Duplicate Test Filing',
      email: 'archive-test@oldtown.org',
      roundId: roundClimate.id,
      roundName: roundClimate.name,
      amount: '12000.00',
      submissionDate: addDaysIso(today, -40),
      ownerId: elena.id,
      status: 'Assigned',
      archivedAt: new Date(`${addDaysIso(today, -12)}T09:00:00.000Z`),
    });
    await tx.assignment.create({
      data: {
        applicationId: archivedApp.id,
        reviewerId: hannah.id,
        assignedById: elena.id,
        dueDate: new Date(`${addDaysIso(today, -20)}T00:00:00.000Z`),
      },
    });
    await tx.review.create({
      data: {
        applicationId: archivedApp.id,
        reviewerId: hannah.id,
        impactScore: 3,
        feasibilityScore: 3,
        budgetScore: 3,
        comments: 'Withdrawn by applicant in favor of consolidated regional submission.',
        status: 'completed',
        completedAt: new Date(`${addDaysIso(today, -21)}T10:00:00.000Z`),
      },
    });
    await recordApplicationEvent(tx, {
      applicationId: archivedApp.id,
      actorId: elena.id,
      eventType: 'archived',
      summary: 'Application archived by Elena Vance (superseded by regional filing)',
    });
  });

  return true;
}
