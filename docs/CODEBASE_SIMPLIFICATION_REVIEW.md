# Codebase Simplification Review

Reviewed November 30, 2026. This review looks for duplicated behavior and styling, unused code, overlapping dependencies, and abstractions that add upkeep without making a workflow easier to understand. The goal is to reduce maintenance burden while preserving the app's behavior, accessibility, responsive layouts, and established visual design.

The review examined application source, styles, utilities, stores, and dependencies. The first two cleanup recommendations were implemented on the review branch and tested as noted below. No production build was run.

## Summary

The codebase does not appear broadly over-engineered. Most of its structure maps to distinct workflows or to database boundaries that need to remain clear. There are several concrete, localized opportunities to remove repetition. I recommend doing those in small steps and checking the affected screens after style changes.

## Cleanup completed in this pass

- Removed the unused `getStatus()` helper and the commented-out `normalizeStatus()` implementation.
- Consolidated the repeated 1,000-row loader and one-or-many relation handling in `src/lib/supabase-data.ts`.
- Reused the shared relation helpers in the Catalog, Changeover, Page Audit, and Rankings stores, including the repeated Segment relation conversion.
- Replaced duplicate Catalog/Changeover error-message helpers with `getErrorMessage()` in `src/utils/get-error-message.ts`.

The existing suite passed: 5 test files, 29 tests. `npm run type-check` and `git diff --check` also passed. The test command printed the existing notice that `baseline-browser-mapping` data is over two months old.

## Remaining cleanup candidates

### Repeated Page Audit schema entries

`PageAuditPage.vue` defines separate 2026 and 2027 checklist arrays. Several entries are identical, while a smaller set differs by label or field presence. A shared base checklist with explicit year-specific overrides could reduce duplication, but the current year-specific differences must remain visible and easy to review.

## Styling and dependency opportunities

### Button styles

The shared `.app-button` styles already exist in `src/styles/base.css`, while Page Audit, Changeover, task forms, Changeover forms, and user settings each define local `.primary-button` and `.secondary-button` rules. Their dimensions and colors overlap but are not perfectly identical. A gradual move to shared button variants could reduce repeated CSS; keep page-specific spacing and states local, and compare the screens before accepting any visual change.

### Date formatting

Task date labels now use the existing `date-fns` dependency, and the separate `dateformat` package was removed. Representative date-only, local timestamp, and UTC timestamp samples matched the old output in the app's local timezone. The production bundle increased by about 3.8 KB compressed because the required `date-fns` formatter adds more code than the removed package contributed.

### CSS custom properties

`tokens.css` now drops ten custom properties that a repository-wide reference scan found only in the token declarations and this review note. The style guide's Updated color now points to the live `--color-body-updated` token instead of the unused teal palette token.

## Complexity reviewed and retained

- `TaskList.vue` is large, but it coordinates Active Work and Published & Updated behavior, filtering, drag-and-drop, pagination, and task actions. Splitting it only to lower its line count could make the workflow harder to trace. Extract a responsibility only when it has a clear boundary or makes a real change easier.
- `ReferenceDataPanel.vue` backs the Make, Model, Segment, and Author catalog views. Its shared behavior is useful; review conditional branching before splitting it into separate implementations.
- Changeover contains both a wide table and compact cards. This is intentional because the team asked for different desktop and narrow-screen layouts; do not collapse them at the cost of responsiveness.
- `floating-vue` and `vue3-popper` are both active: one provides hover tooltips and the other interactive task popovers. They overlap as UI libraries, but replacing either could affect established interactions. Treat consolidation as optional and only after confirming a single library supports both needs.
- Demo fixtures under `src/test/` are loaded when Supabase is not configured. They are not unused production leftovers.
- Catalog, Changeover, Page Audit, Rankings, and Publication Tracking have separate stores and row mappers. Their responsibilities and database shapes differ, so merging them would likely increase coupling rather than reduce complexity.

No component split or popover-library replacement is recommended in this pass. File size alone did not reveal a specific maintenance problem, and the current separations follow real workflow or interaction boundaries.

## Disposition

- The Page Audit checklist definitions now share their common fields while keeping the 2026 labels and field list intact.
- Page Audit and Changeover use shared variants for their matching primary actions and filter-clear buttons. Form-specific secondary styles remain separate where their dimensions or colors differ.
- Date formatting uses `date-fns`, the redundant `dateformat` dependency was removed, and ten unreferenced CSS custom properties were deleted after checking all project files.
- Large components and overlapping popover libraries remain unchanged because their current boundaries serve distinct layouts and interactions.

## Limits

This review does not claim runtime performance problems or behavior defects. It did not inspect the hosted Supabase project. Existing audit notes about handwritten Supabase response types and lint warning counts were not revalidated in this pass. npm reported 21 dependency advisories during package removal (1 low, 4 moderate, 15 high, and 1 critical); no automatic dependency fixes were applied.
