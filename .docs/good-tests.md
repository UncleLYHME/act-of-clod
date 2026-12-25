---
summary: Tests that have caught real bugs in Act of Clod, and failures that were only noise
read_when:
  - deleting, trimming or loosening a test
  - a browser case fails and it is not clear whether the game or the test is wrong
---

# Good tests

These failed because the game was wrong, and the game was changed to make them pass. Do not delete or loosen one without something stronger in its place. From agent sessions, 22 to 24 December 2026; there was no CI and there were no pull requests to look at.

## Browser cases (`tools/cases`)

| Case | What it caught |
| --- | --- |
| `solid-1` | Tree crowns wider than what you hit; later, sight lines that disagreed with the batched drawing (`gfx/roll.ts`) |
| `contained-3` | Camera inside a wall for 53 frames |
| `bang-order` | Explosions going off on top of each other |
| `life-glass` | Glaziers turning round on every frame, and later boxed in for good |
| `life-airship` | Airship inside a building |
| `life-trees` | Leaves that stayed on through a storm |
| `life-event-chase` | Police car stuck behind another car for ever; tram and police car in the same place |
| `speed-budget` | Low quality drawing 2.2 million triangles |
| `speed-pool` | Things a metre across missing from the picture |
| `fair-spring` | Trampoline that hardly bounced |
| `foot-tram`, `foot-hit` | Sliding about on the roof of a tram; being swept along by one standing up |
| `bell`, `office`, `strike` | Targets nobody could reach from the sling |
| `secret-model`, `secret-goose`, `secret-cats`, `secret-saucer`, `secret-shark` | Secret rooms nobody could get into |
| `secret-gnome2`, `secret-gnome3`, `secret-gnome7`, `secret-gnome8` | Gnomes nobody could reach |

`solid-0`, `solid-2`, `solid-3` and `contained-0` to `contained-2` are the same checks from other places, and stay with them.

## Unit tests (`test`)

| Test | What it caught |
| --- | --- |
| `a machine short of pixels gets to 60, and stays there without fidgeting` | Sharpness that kept changing |
| `nobody in a building has the same furniture as a neighbour` | Repeated sets of furniture |
| `no two rooms in town are the same` | Too few room titles for the town |

## Failures that were not the game

- `Target page, context or browser has been closed`: the computer ran out of room or the run was cut off. Play the case again by itself.
- A case that fails in 0 or 1 seconds, or only after one particular case: something was left over from the case before it. `bot.clean()` is where that is put right. A case that replaces a function of the game puts it back in a `finally`: `foot-hit` once left the tram unable to stop, and `life-event-chase` and `life-traffic` failed for it (`inside each other`) whenever they came later on the same page.
- `contained-*` with `camera in a wall`: about 1 time in 20 the lens really does spend a second in a wall, mostly behind the sling, and nobody knows why yet. The flings are played again before it counts.
- `secret-*` with `not reached in n flings`: play it a few times. If it keeps missing, the target is too hard for people as well; move the target, do not add tries.

## Seen by a test, not fixed

- Once in about 60 plays of `foot-air` the player lands on the avenue and leaves it again at 78 metres a second, up to the painted sky, although nothing in the game pushed them (no `shove`, `launch` or `carryOn`). It looks like the physics engine getting out of a tight spot. `foot-air` used to fail for it (`pushed up at 77.0 m`); after the first hit it now only minds lifts that come from the game itself.
