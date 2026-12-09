# Architecture decisions

Each record explains one choice in the live site and what would make us reconsider it.

## Portfolio and content

- [001 · Keep the old portfolio book as an archive](001-archive-the-book.md)
- [002 · Give each published view a URL that works before JavaScript loads](002-give-each-view-a-url.md)
- [003 · Validate the full catalog before publishing fields](003-validate-the-full-catalog.md)
- [004 · Show the views a project has content for](004-derive-views-from-content.md)

## Interaction

- [005 · Give one scheduler control of scene motion](005-use-one-motion-scheduler.md)
- [006 · Keep Waveboard scores and sharing choices in the browser](006-keep-game-preferences-local.md)
- [009 · Let touch gestures drive the scene’s existing springs](009-drive-touch-with-scene-springs.md)

## Build and delivery

- [007 · Deploy the build that passed the browser tests](007-deploy-the-tested-build.md)
- [008 · Typecheck Vitest and Playwright separately](008-typecheck-each-test-runner.md)
- [010 · Parallelize CI jobs and shard Playwright across runners](010-parallelize-ci-and-shard-playwright.md)

## Write or replace a decision

1. Start with the choice a future maintainer might undo and why you made it. Give each independent choice its own file. For setup steps or an implementation plan, use the [documentation map](../../README.md#where-documentation-and-work-belong).
2. Choose the next unused three-digit number after checking open ADR changes. Name the file `NNN-short-decision.md`, follow the headings in [ADR 007](007-deploy-the-tested-build.md), and link it under the relevant topic above.
3. Date the status. Use **Proposed** while the choice is open and **Accepted** once agreed. Link the issue or PR that records the decision, the code or test that shows adoption, and the relevant guide. Distinguish checks you ran from checks someone can run later.
4. When a choice changes, add a new ADR and link both records to each other. Mark the earlier record **Superseded** for a full replacement. For a partial replacement, name the part that changed and keep the rest in force.
