---
summary: Tests that have caught real bugs in Act of Clod, and failures that were only noise
read_when:
  - deleting, trimming or loosening a test
  - a browser case fails and it is not clear whether the game or the test is wrong
---

# Good tests

These failed because the game was wrong, and the game was changed to make them pass. Do not delete or loosen one without something stronger in its place.

## Browser cases (`tools/cases`)

| Case | What it caught |
| --- | --- |
| `solid-1` | Tree crowns wider than what you hit; later, sight lines that disagreed with the batched drawing (`gfx/roll.ts`) |
| `contained-3` | Camera inside a wall for 53 frames |
| `bang-order` | Explosions going off on top of each other |
| `life-glass` | Glaziers turning round every frame, getting boxed in or replacing a broken sheet in the street |
| `tidy-ducks` | The lead duck’s bill went through a vending machine. Track the tip of the bill against fixed obstacles on all six walks. It extends past the collider |
| `foot-removals` | Blame for piano keys can change when a car hits the wreckage. Check it at impact, before the car reaches it |
| `life-airship` | Airship inside a building |
| `life-trees` | Leaves that stayed on through a storm |
| `life-event-chase` | Police car stuck behind another car for ever; tram and police car in the same place |
| `speed-budget` | Low quality drawing 2.2 million triangles |
| `speed-city` | Clod Peak drawing 3,631 pieces on Fast. Keep the long views across the river as well as the summit. |
| `weather-ridge` | The western ridge showed through the fog from Clod Peak and the sun flattened overhead. Check the plaster joints from two positions along the north wall and at the eastern bend, where a single panel once stretched to 80 m. |
| `speed-pool` | Things a metre across missing from the picture |
| `fair-spring` | Trampoline that hardly bounced |
| `foot-tram`, `foot-hit` | Sliding about on the roof of a tram; being swept along by one standing up |
| `bell`, `office`, `strike` | Targets nobody could reach from the sling |
| `secret-model`, `secret-goose`, `secret-cats`, `secret-saucer`, `secret-shark`, `secret-press` | Secret rooms nobody could get into |
| `secret-gnome2`, `secret-gnome3`, `secret-gnome7`, `secret-gnome8` | Gnomes nobody could reach |

`solid-0`, `solid-2`, `solid-3` and `contained-0` to `contained-2` are the same checks from other places, and stay with them.

## Follow a crew

- `node tools/removals.mjs` checks the last grip, the pulley, the crash sound, the bill and what stays on the pavement after the movers get up and the next fling starts. Keep bystanders clear of all three strikes and check Gary’s actual footing before each swing. A blocked spot can shift him out of reach.
- `node tools/glassworks.mjs` follows each sheet by identity, blocks a doorway and checks a second accident after the carriers recover. Keep the landings inside the shopfront, beside the bath and sofa and in the bank. In the alley behind Side Effects, check that the worker clears the open door without making their partner abandon the pickup. Check the shoes on the bank step with `test/stride.test.ts`.
- The same command runs `tools/glass-streets.mjs`. Leave Gary where he broke the glass and check that the workers can walk round him. Try a blocked crossing and a second hit that lands a worker on the opposite pavement.
- `node tools/zebras.mjs` walks both ways along the centre and each edge of both avenue crossings. Keep parked cars and street furniture in place for all 12 walks.
- `node tools/reading.mjs 60` starts on the road side of the kerb. A lamp used to push Gary sideways before he reached the library. Keep the straight approach and pair it with `test/verges.test.ts` for all five civic entrances.
- `node tools/terraces.mjs` follows the compass from behind flats 48 and 62. The closest mapped square at 48 was on the other side of the plywood. At 62, skipping the first square sent the walker into a support. Pair this with `test/terrain.test.ts` so a level clearance check cannot send a walker downhill to avoid an open slope.

## Unit tests (`test`)

| Test | What it caught |
| --- | --- |
| `a machine short of pixels gets to 60, and stays there without fidgeting` | Sharpness that kept changing |
| `nobody in a building has the same furniture as a neighbour` | Repeated sets of furniture |
| `no two rooms in town are the same` | Too few room titles for the town |

## Failures that were not the game

- `Target page, context or browser has been closed`: the computer ran out of room or the run was cut off. Play the case again by itself.
- A case that fails in 0 or 1 seconds, or only after one particular case: something was left over from the case before it. `bot.clean()` is where that is put right. A case that replaces a function of the game puts it back in a `finally`: `foot-hit` once left the tram unable to stop, and `life-event-chase` and `life-traffic` failed for it (`inside each other`) whenever they came later on the same page.
- `fair-theirs` with `blamed for everything in the next fling`: until 2026-12-24 it took the first quiet moment for the end. A wall that has come off a building tumbles for up to eight seconds and can lie still in between.
- `contained-*` with `camera in a wall`: this one is the game. Until 2026-12-24 it was let off now and then; since then `dodge` in `src/game/camera.ts` has the last word on where the camera goes, and one frame in a wall is a failure.
- `secret-*` with `not reached in n flings`: play it a few times. If it keeps missing, the target is too hard for people as well; move the target, do not add tries.
