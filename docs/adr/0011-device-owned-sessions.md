# ADR 0011: The device owns the live session; saves are idempotent snapshots

- **Status:** Accepted
- **Date:** 2026-11-28

## Context

The live workout saved each tick with its own Server Action, waited for the server to return an id before showing a new set, and kept typed-but-unticked values only in component state.

- In a gym with poor signal, "Add set" froze until the network answered.
- React runs a client's Server Actions one at a time, so quick ticks queued behind each other.
- A reload lost anything not yet ticked.

PRODUCT.md also asks for sessions you can change on the fly: add, skip, reorder or swap exercises, and save the result back to the routine.

## Decision

**Set ids are made on the device** (`crypto.randomUUID()`), so a set exists the moment it's tapped.

**The device saves snapshots.** After each change (debounced while typing, at once on a tick), the session sends the whole workout as it holds it, plus ids it removed, to `public.save_sets`.

- That runs in one transaction: delete, then upsert by id.
- Sending the same snapshot twice changes nothing. Retries and a future offline queue need no deduplication.
- A failed save retries with backoff (2 s, 4 s … 30 s), and the header shows "Not saved yet, retrying".

**Order comes from the device.** An exercise's position and a set's number are its index in the session's arrays, so reordering and deleting are array operations.

- The `(workout_id, exercise_position, set_number)` uniqueness check is **deferred to commit**, so a swap that briefly duplicates a position within the transaction is valid.

**Typed values persist on the server**, not in device storage: an unticked set's numbers are part of every snapshot, so a reload restores them. The original plan (IndexedDB drafts) would have kept them on one device only.

**One component for live and finished workouts.**

- A finished workout opens in the same editor.
- Edits flow through the Phase 2 triggers, which recompute its stats and every later PR flag (ADR 0009). Those saves revalidate the screens that show them.
- Finishing can write the session's shape (exercises, order, set counts) back to its routine.

**Training details:**

- RPE per set: 6–10 in half steps, enforced in the database.
- Notes per workout.
- A rest-timer default per member. The end time survives reloads, and it chimes as well as vibrates, since iOS has no vibration API.
- "Last time" hints, and a next-weight suggestion from `suggestNext()`: double progression, rounded to real plate steps, unit-tested.

## Consequences

**Positive**

- Nothing in the set-logging path waits on the network.
- The save protocol is already the shape an offline outbox needs: whole, idempotent snapshots.
- Correcting history is safe: stats and PRs follow the data.

**Negative**

- **Every save sends the whole workout.** At most a few hundred rows, so a few KB; fine for one workout, and it buys idempotency.
- **Two tabs editing the same workout: the last snapshot wins.** Acceptable for a personal log.
- **A row that can't be saved as typed is left out of snapshots.** Examples: over the weight limit, or an RPE out of range. It is flagged on screen, and the database keeps its last good values until it's fixed.
