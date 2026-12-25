---
summary: Code map, core rules and test tools for Act of Clod
read_when:
  - changing gameplay, the town, scoring or rendering
  - adding an object, room, clause, mode, kind of weather or control
---

# Architecture

- `src/rules/`: pure scoring (`claim.ts`), dares, clauses, and time of day and weather (`conditions.ts`). No three.js, no physics. Tested with `pnpm test`.
- `src/rules/people.ts`: fees, strengths and weaknesses. `catalogue.ts`: every item, whose shop it is in, price and effect. `shop.ts`: wallet functions. `gearOf(person, wallet)` turns all of it into multipliers; `fling.ts` and `game.ts` apply them.
- `src/core/save.ts`: `save.people[id]` holds money, clothes and injuries of one person; `sitter(save)` is whoever is in the chair. `lifetime` is shared, only grows, and sets the rank.
- `src/physics/`: Rapier world. `Thing` is any object with a price; its `nature` decides how it behaves (bolted, loose, fixed, glass, moved).
- `src/actor/`: ragdoll (`ragdoll.ts`, `pose.ts`) and how it looks (`doll.ts`, `head.ts`, `limbs.ts`, `outfits.ts`), what it wears (`wardrobe.ts`) and what is wrong with it (`bandages.ts`).
- `src/world/`: the town. `plans.ts` lists the buildings, `town.ts` places everything, `landmarks.ts` holds the special cases, `context.ts` is the building kit.
- `src/world/trees.ts`: every tree, its season, snow, bareness and sway. `props.ts` `tree()` only plants.
- `src/world/collapse.ts`, `rubble.ts`: a storey that fails takes the rooms above with it, weak side first. Each room bursts into lumps from one shared pool, some before they land, and walls peel off on the way. Nothing here tips over in one piece.
- `src/world/spout.ts` is the fountain, `airship.ts` the balloon (above every roof except over the plaza), `movers.ts` the tram.
- `src/life/`: everybody and everything that moves by itself. `life.ts` owns it and deals it again on every reset.
  - `notices.ts`: what every sign says, by weather, hour, news and flings. `board()` registers a sign under its name in `site.boards`; add a line to `SAY` to give it opinions, otherwise it is treated as a shop.
  - `rhythm.ts`: one table for how the hour and the weather change the town: who is out, asleep, at work or driving, and which happenings are likely. Change numbers here, not in the code that uses them.
  - `body.ts`, `crowd.ts`, `looks.ts`, `acts.ts`: one instanced mesh for a whole crowd, how people are built and dressed, and every pose. `actor.ts` is one person with a body in the physics; `walker.ts` steers them; `post.ts` is somebody who goes back to their place after being knocked over.
  - `residents.ts`, `floor.ts`, `jobs.ts`, `switchboard.ts`: who is in each room, where they can stand, what furniture is for, and the lights (`src/gfx/lights.ts` holds the moods).
  - `streets.ts`, `pavement.ts`: people who are out, on a map of the pavement worked out from the colliders.
  - `traffic.ts`, `car.ts`, `fleet.ts`, `roads.ts`: drivers. `Fleet` is what stops two vehicles sharing a place; anything new on wheels has to `join` it.
  - `hoist.ts` (the piano), `glaziers.ts` (the pane), `regulars.ts` (stalls and bouncy castle): crews with a job that goes wrong at random.
  - `happenings/`: things that start by themselves. `director.ts` picks, `stage.ts` lends out people, streets, lights and traffic. A new one implements `Happening`, goes in the list in `director.ts`, and gets a line in `rhythm.ts` and in `EVENTS` in `tools/cases/life.mjs`.
- `src/world/building.ts`, `shell.ts`: buildings you can go through and knock down. `secret-rooms.ts` places the hidden rooms. `edge.ts` is the painted studio round the town: solid, visible, nobody gets out.
- `src/world/rooms/`: what is in every room. `flats.ts`, `offices.ts`, `places.ts`, `backs.ts` and `shops.ts` hold the themes; `items/` holds the furniture; `deal.ts` hands every room in town a different theme, title and set of furniture; `layout.ts` puts it on the floor.
- `src/world/climate.ts`: rain, snow, wind, lightning and lamp light. `src/gfx/sky.ts` sets the light for the time of day.
- `src/core/input.ts`: mouse, keys, controller and touch folded into one `Controls` per frame. It also tracks which one is in use. `src/ui/touch.ts` draws the thumb buttons, `navigate.ts` moves round menus without a mouse, `hints.ts` words the prompts.
- Pausing: `src/game/hold.ts` walks the camera round the frozen claimant and puts it back afterwards; `src/ui/hold.ts` is the telephone. `src/ui/controls.ts` lists what every button does and `devices.ts` draws the keyboard, controller and phone; `Input.lit()` says what is being pressed.
- `src/ui/`: HUD, paperwork, the Play page (`setup.ts`), the store (`shop.ts`) and settings (`settings.ts`). A page that moves by itself is a `LivePage`; `Menus.tick` runs it. `src/game/photos.ts` takes the pictures in the store from the real models, the first time each is needed. Trying things on goes through `Game.tryOn`.
- `src/audio/`: all sound, made with Web Audio. `sound.ts` is the only part the game talks to. `desk.ts` mixes (distance, echo, ducking), `synth.ts` has the instruments, `hits.ts`, `voices.ts` and `jingles.ts` are the effects, `sling.ts` and `air.ts` follow the pull and the speed every frame. `takes.ts` records the effects that cost most in a crash a second after the first click and plays those back, because building their audio nodes held up slow phones in a crash. `stock.ts` works out the echo, the noise and the string bit by bit while the menu is up, because the first click has to make the audio context and has enough to do. It guesses 48,000 samples a second; any other rate is worked out in the click. The echo is only handed to the browser after the next picture, or just before the first sound that has any (`Desk.build`), so anything new that starts a sound with an echo outside `play` and `scream` in `sound.ts` has to call `build` first.
- `index.html` holds the loading screen's markup and styles, so it shows before the bundle arrives; `src/ui/loading.ts` drives it. `Town.build` and `boot()` report each job before doing it. A small script in the page says so when the game's own script breaks off or hangs; `boot()` does that for the stylesheet (is `--shout` there, so it has to be in before the script runs) and the physics.
- `src/game/`: `game.ts` is the state machine (menu, aim, flight, claim), `fling.ts` turns contacts into claim lines, `blast.ts` is explosions, `books.ts` moves the money once a fling or a walk is over.
- On foot: a walk is a `Fling` that starts `by: 'foot'` (`strolling`). `fling.foot` is set while they are upright; `topple` hands the body to the ragdoll, `getUp` takes it back. `walker.ts` is the capsule and Rapier's character controller, `onfoot.ts` decides what bumping into things does, `src/actor/gait.ts` poses the body, `src/launcher/deck.ts` makes the sling solid for feet only. While somebody walks the ragdoll is posed and touches nothing. Walks skip dares, firsts and best scores, and pay `ON_FOOT` of the damage. Anything that throws the player about has to go through `flatten` first.
- The version on screen is the one in `package.json`, without a trailing `.0`. `vite.config.ts` puts it in the bundle and in `index.html`. For a new version: raise it there and add an entry at the top of `src/rules/releases.ts`, in words for players. `test/releases.test.ts` fails if either is forgotten.
- `src/gfx/`: one shared surface material (`surface.ts`); colour, finish and pattern live in the vertices, so scenery merges into one mesh.

Rules worth keeping:

- Nothing in town just goes back and forth. If it moves, it picks somewhere to go, and something can go wrong on the way.
- `Life.wild` is off in tests (`bot.clean`): same people every time and no happenings. Turn it on in a case that is about chance.
- `Thing.remove()` only hides what `object` or `skin` draws. Anything drawn another way needs a `skin`.
- Everything a player can hit is a `Thing` with exactly one `Cover`, the kind of damage it is. Dares and clauses count by it.
- `Town.reset()` must restore every object. Anything that changes state in `onKnock` needs an `onReset`.
- Slow motion shrinks the physics step; it never changes the number of steps.
- No downloaded assets.
- No two rooms alike. A new theme goes in the file for its kind of building; `test/rooms.test.ts` checks titles, looks, furniture sets and overlaps. Then run `node tools/rooms.mjs` and look.
- Nothing in town may bounce back faster than it arrived (`LIVELY` in `shell.ts`). A trampoline that did once demolished the town before anybody touched it. Throw people up with `spring` (`ThingSpec`) or `updraught` instead.
- `src/game/blame.ts` says whose fault something is. Things that move by themselves (`moved`, `offstage`, `wilful`) only go on the claim once the player has hit them; anything that pays has to ask it. Whatever the town touches, however gently, is the town's until the player hits it; something in `src/life` that throws things about without touching them does it inside `events.unprompted`. A building, and every collapse, remembers who did it (`culprit`); once somebody else's has come down (`havoc`), whatever is loose is not the player's doing until they hit it. It is kept from one fling to the next until `Game.mend` puts the town back.
- `storeSave` merges with whatever another tab has written since. A new field in `Save` needs a line in `mergeSave`.
- `Batch` shares each shape between everything that uses it (`shape` in `batch.ts`), so never change a geometry after `put`. This is what keeps loading short.

## Speed

Phones are the target: `src/gfx/tier.ts` holds everything Fast, Medium and Best do differently. Touch screens and Fast build coarse shapes without outlines on small parts (`build.coarse`, decided once at boot).

- `src/gfx/kit.ts`: half a floor of a building is one *bundle*, drawn as one piece (near, far, or a plain block for shadows) until a member is moved or hidden; then its members are drawn one by one until it is whole again. `masonry.group` says what belongs together. Bundles are drawn nearest first.
- Every corner of a wall exists once. What is left of a piece from further away (`Batch.outlines`) and the sides of a bundle (`facets`) are lists of corners the pieces already have, put in the batch by `Roll.addView`. `Packer` (`pack.ts`) lays the corners of a bundle down in runs, by which lists use them (`together` in `facets.ts`): lists that pick their corners from all over cost the graphics card time in every frame. Before, the town had three times the corners, and building them was a third of loading. `test/kit.test.ts` compares the result with the plain way (`test/plain.ts`), and fails if a new three counts corners differently.
- `kit.ts` drops its corners from memory once they are uploaded. Do not read or add geometry after `finish`.
- `src/gfx/facets.ts` splits each bundle by the way its faces look, and `kit.view` leaves out the ones that cannot be seen from where the camera is. On an Apple chip corners cost more than pixels.
- `src/gfx/pool.ts` draws every ordinary mesh in the scene in one go. Meshes stay in the scene and are moved, hidden and reparented as usual; swapping one's geometry or material takes it out of the pool. Meshes added after the build are drawn by themselves.
- `src/world/blinds.ts` hides the furniture of rooms nobody can see into, `src/gfx/distance.ts` small things far away.
- `Batch.bake` writes normals in bytes and colours and looks in shorts, rounded as `tints` and `looks` (`surface.ts`) do it. A new attribute has to be packed as well.
- `peep()` compiles the see-through hole only while it is in use, because a shader that can discard makes a phone draw everything behind it too. `post.warm` compiles both.
- All three settings go the same way (`post.ts`): the town with several samples per dot, then `src/gfx/soft.ts` (outlines at full size; glow and corner shade from one small picture), then one pass to the screen. They differ in dots, samples and how closely corners are looked at. `post.strip()` leaves out smooth edges, shade and glow, in that order, when Fast cannot keep up with the fewest dots.
- `dots` in `tier.ts` caps the picture in millions, and `range` in `post.ts` allows for a page wider than its screen. A phone gets slower as it gets hot, so do not spend dots because the first minute has room for them.
- Only Best uses a real reflection map (`shiny`). The others work out the sky from three colours (`clodSky` in `surface.ts`), and `sky.shine` turns the fill light up to match. Glass comes from `glass()` and `pane()` and shows the sky and a made-up street on every setting.
- In `soft.ts`, read depth from the middle of a dot (`snap`), or flat ground gets stripes.
- `fine()` in `batch.ts` keeps the curves on phones: every `prototype`, the player and the sling. The pool simplifies them from a distance (`CELLS`).
- `physics.settle()` drops everything into place at the end of the build, and that is home from then on. Things start asleep; `reset()` leaves alone what was never touched. Putting a body back wakes it at the next step, even with `wake` false, so `physics.hush()` ends every town reset by taking that step and sending it all back to sleep without moving it. Anything that wakes the furniture is paid for on every frame.
- Fast and Medium also define `BRISK` (`hurry()` in `surface.ts`, short lighting maths and plain filtering of the grain). Every setting draws to an 11-11-10 target when `compact()` in `post.ts` says the graphics card can. Any new material has to come from `surface()` or `variant()` to get this.
- `src/world/collapse.ts` takes a falling building apart in turn: at most two rooms released and two bursts per step, furniture rides along as `cargo`, and only a few lumps survive. Rubble uses the `BITS` and `MASONRY` groups so it does not collide with itself. A body that is taken away is only dropped in `clear()`.
- While a building comes down and the player is slower than `ROUGH` (`game.ts`), `physics.step` takes fewer, larger steps, or one slow frame makes the next one slower.
- `src/gfx/roll.ts` replaces three's own list of what to draw in a `BatchedMesh`: it only changes when something is shown or hidden, and the camera and the sun have one each (`seen`, `shape`). It uses three's private fields; `speed-roll` compares it with three, so run that after updating three.
- The shadow map is made by `sky.ts` (`depthOnly`), not by three, and has no colour picture: that would be another 64 MB on Best and nearly half the time of a redraw. Three then leaves the sun's camera alone, so call `updateProjectionMatrix` after changing it. `speed-shadow-map` checks that there still are shadows; run that after updating three as well.
- `src/gfx/sight.ts` leaves out of the shadow map whatever throws no shadow into the picture, or close to it. A map is kept for two or three frames, so `post.render` asks in every frame whether the camera has got further than the map (`lost`), and draws a new one at once if it has. The next ten then have everything in them. Anything that keeps a map for longer (while paused, for example) still has to ask.
- `src/gfx/rest.ts`: things that are not scripted only have their place worked out after they moved or were hidden. If a part of one moves by itself, add one to `userData.stir` on its object. The scene has `matrixAutoUpdate` off, or it would tell everything in it to start again in every frame.
- `game.tryOn` only makes somebody again when they or their clothes are different, so the store may ask as often as it likes.
- `src/game/photos.ts` takes the pictures in the store in steps, about 3 ms of them a frame, from the `tick` of the page that shows them: no page, no work. A frame on the shelf is empty until its picture is there. A new kind of picture that takes long to put together hands over the rest in `then`. In a script, `await bot.pictures()` before looking at a store page.
- Boards are painted on shared sheets (`signs.ts`), so that the pool can draw them together. Do not give one a material of its own.
- `Physics` switches off two of Rapier's searches through every body and shape, one after each step and one for every body taken away. Only soft bodies need them: switch both on again before adding one. `test/physics.test.ts` fails if an update makes the second one matter.
- `physics.step` takes half the steps when nobody is flying and two thirds of them when frames take longer than `LATE` (`game.ts`). Half in mid-flight is too coarse: leaning on a crate sets it off.
- A limb caught between the rest of somebody and the ground pulls a joint apart, and Rapier closes it again within one step, however fast that has to go: people left hard landings at 78 metres a second. `src/physics/steady.ts` does not let a step add more energy to the limbs than whatever they touch or hold could have given them. Anything new that throws people from inside a step (a joint, a motor, a moving platform) has to be counted in `pushed` (`physics.ts`), or it will feel like a thud. Speeds set by the game itself are not affected. The solver can also close the gap by turning the whole fall round, which makes no energy, so `bounced` limits how fast a step can send somebody away from what they hit: a share of the speed they came in with, or the `bounce` of the thing if that is more. After some steps Rapier reports no impulse for contacts that did push. A change in somebody's overall speed gives those away, and then everything near them counts as touched.
- Telling a kinematic body to stay where it is costs as much as moving it. `Actor.place` does not.
- Measuring somebody for bandages costs far more than making them. From the moment they are dressed, `Doll.update` takes one measurement a frame, which `Fit` writes down, and then makes one bandage of each kind to throw away, because the first is slow (`practise` in `bandages.ts`). A bandage that needs a new measurement has to be in `sizeUp` too, or it is taken in the middle of a crash; `test/bandages.test.ts` fails then. What is measured must not change shape: new clothes are a new `Doll`.
- Street people further than `FAR` (`actor.ts`) move every fourth step and animate every third frame.
- Residents out of the picture (`Crowd.sees`, the same test that decides who is drawn) get two turns a second and no pose, unless the player is within `REACH` of them (`residents.ts`). Whoever comes into view gets all the time they missed at once, before they are drawn. Their lights are seen from further off than they are, so whoever carries one gets more turns. `life-unseen` checks.
- Safari runs scripts and WebAssembly several times slower on a plain `http://` address than on `https://` or localhost. Measure there before believing a phone is slow. Loading is split up (`finish`, `collect`, `settle` are async and report a share) so the ruler keeps moving.
- `node tools/bench.mjs` measures each kind of frame and compares with a saved run. Only a real graphics chip gives useful numbers. `node tools/play.mjs <folder> <port> <address>` serves a build to a phone and logs what the phone reports.
- `src/core/pace.ts` rounds frame times to the beat of the screen (`steady`), aims for 120 once a screen has shown it can, and finds the sharpest picture that keeps up while playing. A lower setting takes more than half of the frames in a measurement being slow, not a few very long ones. `?fps` shows frames a second, the setting and the resolution.
- If the browser takes the graphics away (`webglcontextlost`), the page reloads once, then asks for room.
- `node tools/e2e.mjs speed` holds the budget: triangles, draws, sleeping furniture, bundles that go back together, a pool that matches its meshes.

## Screens

- `src/ui/fit.css` is loaded last and holds what changes with the size of the screen. Upright and sideways are told apart by `orientation`, never by width alone. Use `cqw`/`cqh` (what is left inside the notch), not `vw`/`vh`.
- Anything placed from script goes through `within()` in `dom.ts`: `#ui` starts below the notch and is zoomed on large screens.
- `src/ui/turn.ts` asks once to turn a phone sideways. Upright still works.
- `node tools/sizes.mjs [size or page ...]` opens every page at 16 sizes, several of them in one town, and reports what is cut off, overlapping, too small to hit or too small to read. Pictures go to `shots/sizes`.
- Anything explosive outdoors sets `touchy`: how hard it has to be knocked. Caught in a blast it goes on the list in `src/game/lit.ts`, fizzes, and goes off in turn. Never set off several things in the same instant; players cannot tell what did it. `bang-order` checks.
- Things inside a room only explode when somebody is near (`GUEST` in `shell.ts`), or one bang sets off the whole street.
- Anything with wheels gets its glass and people from `cabin` in its `ThingSpec` (`src/world/vehicles.ts` for the shapes, `src/world/cabins.ts` for what happens to them). `screen: true` cracks before it goes, everything else bursts. All panes are one instanced mesh; seated people are `Figure`s with no physics. `cabins.board` fills a car and mends it, `out` takes the driver out, `empty` everybody. Seats and roof leave room for a head and a cap, not for tall hats. `cars-*` checks.
- Every control needs a key, a controller button and a thumb button, a line in `hints.ts`, and a row in `controls.ts` for each device.
- A sound made by something in the town needs `at`, or it plays in the player's ear. A new effect is one entry in `hits.ts`, `voices.ts` or `jingles.ts`; set its loudness and echo in `effects.ts`, then run `node tools/sounds.mjs <name>`. If it is in `KEEP` (`takes.ts`), `k` may only make it louder and `step` must do nothing; `node tools/sounds.mjs same` compares the recordings with the sound made on the spot.
- Nothing solid-looking without a collider, and no collider without a picture. `solid-*` checks both.
- A new shop item needs an entry in `ITEMS` and a case in `wardrobe.ts` (hair: `hair.ts`); its photo takes itself. Supplies need a model in `PROPS` in `photos.ts`. Bandages measure what is worn (`fit.ts`) and go round the outside; hats that cover the forehead need a line in `HAT_TURNS`. Then run `node tools/wardrobe.mjs` and look at the sheets.

# Tools

All need `pnpm dev`. `?manual` stops the loop, then `clod.step(n)` advances it. `?q=low|mid|high` fixes quality. `&blank` leaves out the loading screen and the first picture, which are half the cost of starting without a graphics card: use it unless something looks at the page before the first `clod.step` that draws.

- `pnpm warm` keeps a page with the town already built. Leave it running in the background while you work: `pnpm shot`, a filtered `pnpm e2e` and any script that uses `open()` from `tools/browser.mjs` then start at once instead of building the town first. Use `open()` in one-off scripts too, not `chromium.launch`. A page is used once and thrown away when the game changes. `COLD=1` does without. It keeps only one or two pages, so a full run gains little.
- All tools share one number of Chromes at work at once (`tools/places.mjs`: half the cores, at most 12, and 2 GB of memory for each; `CHROMES=n` changes it for that one command), so several can be started together and the later ones wait. Get yours from `open()` or `launch()` in `tools/browser.mjs`: nothing that starts Chrome by itself is counted. On 16 cores without a graphics card, runs with 12 finished and runs with 15 and 24 failed good tests. Waiting counts towards a limit on the whole command. Times from `bench`, `sweep` and `wander` only mean something with nothing else running.
- Start anything that takes more than half a minute (all of `e2e`, `sizes`, `sweep`) as a background task that reports when it is done, with a limit of 10 minutes, and do something else meanwhile. Do not `sleep` and look again, and do not wrap it in `timeout 110`: runs that were cut off had to be played twice.
- `pnpm e2e [name ...]` (`fair-*` for money, retries and blame, `foot-*` for walking): reaches every landmark and secret, plays every mode, checks the weather, shops, checks reset, leaks, ghosts and the camera. Names filter by prefix. `--failed` plays only what has not passed since it was last asked for, including what a run that was cut short never got to; play everything once more before committing. `WORKERS=n` sets how many browsers. While editing, run it on a build: `pnpm build && pnpm serve`, then `BASE=http://localhost:5261`.
- `node tools/devices.mjs [keys|pad|touch|upright]`: from the title to a claim form with only a controller, or only fingers, plus the pause and controls pages on each, holding the phone either way up. Screenshots go to `shots/`.
- `node tools/rooms.mjs [building]`: contact sheets of every room.
- `node tools/real.mjs`: one fling with real mouse and keyboard events.
- `node tools/sounds.mjs [name ...]`: records every sound through the real mixer, fails on silence, clipping or bad samples, and writes a `.wav` of each to `shots/sounds/`. `fling-<person>` is a whole fling.
- `node tools/wander.mjs [seconds]`: twelve people let loose on foot. Finds holes in the floor, places to get stuck, and what walking earns: it should stay below what flinging does.
- `node tools/sweep.mjs [--all]`: 45 flings (90 with `--all`) for balance and simulation cost. Rerun after changing values or layout.
- `node tools/wardrobe.mjs [person ...]`: contact sheets of every item with every stage of bandage.
- `pnpm shot <name> <js>`: screenshot into `shots/`.

# Hosting

- `Dockerfile` builds the game and serves `dist/` with nginx; `compose.yaml` is what Coolify runs. No database, no secrets, nothing on the server but files.
- `nginx/default.conf` sets the security rules (`Content-Security-Policy`) and caching. Anything new that loads from another address, or runs code from a string, is blocked there and not in `pnpm dev`, so play the container before releasing. `pnpm e2e` cannot run against it, because it hands the page code as text.
- `public/licenses.txt` ships with the game. Update it when a dependency that ends up in the build is added or gets a new version.
