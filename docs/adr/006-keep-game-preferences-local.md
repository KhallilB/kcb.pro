# 006 · Keep Waveboard scores and sharing choices in the browser

## Decision

Save the personal best on this device when the player chooses scores or sharing, and send game events only when the player opts into sharing.

## Status

Accepted. Recorded 8 December 2026 from the implementation on main at `a4f749f`.

## Context

A player can decline storage, save a score locally, or share interactions. The old settings used cookies, which the browser attaches to requests.

## Options considered

- Chosen — store the choice locally and send events without credentials.
- Rejected — keep scores and preferences in cookies when only the browser needs them.

## Consequences

Clearing browser storage loses the score and choice. The game still works when storage is blocked.

## What this misses

The Worker can check an event’s method, origin and name. It cannot verify the player’s local consent.

## Threat model

The browser prevents accidental sharing by default. The Worker limits each stored event to the game and interaction names.

## Non-goals

Verifying scores or building a cross-device leaderboard.

## Revisit when

Scores need to follow players across devices, or the server needs proof of consent.

## Adoption

Opening the game migrates the old cookies. The browser checks the sharing choice before sending an event.

## Validation

The browser scenarios cover player choices, and the handler tests cover which requests the Worker accepts.

## Links

[Preference reader](../../app/site/eclipse/game-preference.ts) · [Event handler](../../server/game-events.ts) · [Browser tests](../../tests/e2e/wave-game.spec.ts) · [PR #178](https://github.com/KhallilB/kcb.pro/pull/178)
