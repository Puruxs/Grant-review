# Acceptance Checklist — Source: Assignment 19

Track each item as `Not started`, `In progress`, `Verified`, or `Cut`. Add evidence (test name, route, screenshot, or commit) for every Verified item. Do not mark an item Verified based only on UI appearance.

## 1. Accounts and roles
- [ ] Email/password sign-in.
- [ ] Program officer and reviewer roles.
- [ ] Program officers can create, edit, archive applications, assign reviewers, and record decisions.
- [ ] Reviewers can only access applications assigned to them.
- [ ] Reviewers can record reviews and declare conflicts.
- [ ] Server rejects reviewer attempts to create/edit/archive applications or assign reviewers.

## 2. Grant applications
- [ ] Required fields: organization, contact email, funding round, exact decimal amount, submission date, owning officer.
- [ ] Program officer can edit applications.
- [ ] Archive hides from default views without deleting review history.
- [ ] Restore is supported.

## 3. Review scores
- [ ] One review per reviewer/application assignment.
- [ ] Impact, Feasibility, Budget Justification each score 1–5.
- [ ] Written comments.
- [ ] Draft can be saved and edited.
- [ ] Completed review cannot be changed.
- [ ] Conflict declaration stores a short reason.
- [ ] Application detail shows every completed review, reviewer name, scores, and comments.

## 4. Status lifecycle
- [ ] Supported lifecycle: Submitted → Assigned → Under Review → Decided.
- [ ] Assigning reviewers moves application to Assigned as specified.
- [ ] Officer can move application to Under Review once reviewing is underway.
- [ ] Decided requires at least three completed reviews.
- [ ] Conflict reviewer cannot be assigned.
- [ ] Any invalid transition is rejected server-side with an explanatory message.

## 5. Reviewer assignment
- [ ] Officer can assign multiple reviewers to an application.
- [ ] Active assignment means review not yet completed.
- [ ] Maximum five active assignments per reviewer.
- [ ] Conflict and workload-limit violations rejected server-side.
- [ ] Officer can remove assignment only before review completion.
- [ ] Due date can change only before review completion.
- [ ] Reviewer has one list of all assigned applications.

## 6. Finding applications
- [ ] Viewer sees only applications they are allowed to see.
- [ ] Search organization name and contact email.
- [ ] Filter by funding round, status, owning officer, and overdue reviews.
- [ ] Sort by submission date, amount requested, or status.
- [ ] Server-side pagination includes total matching count.
- [ ] Filtering/sorting/pagination happen on server, not by loading all rows into browser.

## 7. Bulk assignment and CSV
- [ ] Officer selects a funding round and reviewer set.
- [ ] Attempts assignment of each selected reviewer to each application in the round.
- [ ] Returns per-pair success or refusal reason.
- [ ] Refusal reasons include conflict of interest and five-active-assignment limit.
- [ ] CSV exports every completed review in the round.
- [ ] CSV breaks out each criterion score.

## 8. Dashboard
- [ ] Open applications count.
- [ ] Applications overdue for review count.
- [ ] Applications ready for decision count.
- [ ] Amount requested this month.
- [ ] Breakdown by status.
- [ ] Breakdown by funding round.
- [ ] Applications decided per week over the last eight weeks.

## 9. Immutable history
- [ ] Timeline records application creation.
- [ ] Timeline records status changes, old/new status, and actor.
- [ ] Timeline records reviewer assignments and removals.
- [ ] Timeline records comments from program officers/reviewers.
- [ ] Timeline cannot be edited/deleted after creation, including by officers.

## 10. Overdue alerts
- [ ] Overdue assignments appear in officer alert area.
- [ ] Navigation displays alert count.
- [ ] Officer can dismiss alert.
- [ ] If due date changes and later passes again before completion, alert reappears.

## Submission / operational
- [ ] Public GitHub repository with incremental commits.
- [ ] Free-tier hosted application URL, or honest record of deployment blocker.
- [ ] Seeded demo data.
- [ ] Demo credentials for every role in `SUBMISSION.md`.
- [ ] Secrets are environment variables, not committed.
- [ ] Five required docs completed honestly.
