# Calendar privacy and title filters — December 10, 2026

Status: Nick explicitly authorized production release on December 10, 2026.
Migration 024 applied; all 50 calendar accounts retain safe defaults. Deployment
is proceeding after validation. Nick will test; no public reply posted.

## Behavior

Each source now has a Privacy & event filters editor. Title exclusions match
case-insensitive substrings (for example, Busy). Each destination defaults to
Busy only; users can explicitly choose event details for a personal destination.
Details include title, description, location and the available Google Meet link.
Guests, organizers and attachments are not copied. Copies remain marked private.
CalConnect's tagged copies are always excluded to prevent its own sync loops.

For the requested setup, both work calendars are Sources, each sends Busy to the
other and details to the personal calendar. The personal calendar can remain a
destination only. Add Busy as an exclusion to each work source if old competitor
copies use that title. This also excludes genuine event titles containing Busy.

Saving rules does not rewrite existing copies. New events and subsequent source
updates use the rules; title exclusions also apply to backfill. Changing an
existing source event to an excluded title removes its tracked CalConnect copies.
Failed deletion retains the mapping for a later retry rather than losing track.
No automatic historical cleanup of competitor-created copies is included.

## Staged account changes

| Target | Exact operation | Intended effect | Approval |
| --- | --- | --- | --- |
| CalConnect production Supabase user_accounts | Apply supabase/migrations/024_calendar_sync_rules.sql: add non-null JSONB sync_rules with empty exclusions and destination modes; require JSON object | Store user-selected rules; preserve Busy defaults for all existing accounts | Approved for immediate release |
| Existing CalConnect Vercel production deployment | Deploy this validated change after migration 024; preserve disabled lifecycle email and automation settings | Make privacy/filter controls and sync handling available | Approved for immediate release |
| Owner-only calendar test | With Nick's test calendars, verify work A/B Busy copies, details to personal, title exclusion, update and cleanup; remove only test-created events | Verify Google API behavior before announcing availability | Awaiting Nick |
| AppSumo drummersgabe question, “Ignoring certain events?” | Post the exact reply below only after deployment and owner smoke check pass | Answer accurately and invite the prospect to try the feature | Awaiting Nick |

Migration 024 must precede deployment: sync config reads fail closed on a missing
column. Rollback is the previous application version; retain the additive column.
No billing changes or lifecycle email sends are part of this release.

## Validation

68 Jest tests pass across 10 suites. Coverage includes creation, recurring
creation, source updates, Busy privacy defaults, title exclusions, details
clearing, deletion failure tracking and account ownership checks. TypeScript and
git diff whitespace checks pass. Production build succeeds with build-only
placeholder Supabase settings; no production secrets were used. Provider calls
are mocked in automated tests; live Google calendar verification is pending.

## Public reply for approval

Post only after the live verification above succeeds:

Hey! I'd love to win your business 🙂 We just added controls for this setup: keep
the two work calendars showing Busy to each other, copy event details to your
personal calendar, and skip titles containing “Busy.” CalConnect also automatically
ignores its own copies to prevent sync loops.

The details option copies titles, descriptions, locations and Google Meet links,
without inviting guests again. You'll find it under “Privacy & event filters” on
each source calendar. Happy to help you get your three calendars set up!

Nick
