---
summary: Ideas for Act of Clod after the 0.6 browser release
read_when:
  - choosing the next activity, vehicle feature or change to the town
  - working on the piano, glaziers, street events or the sling roof
  - considering a different layout or importing map data
  - planning vehicle upgrades, nitrous, a stunt ramp or a fuel station
  - deciding when to add rooftop tricks or simulate a resident's day
---

# After Fare game

The two street jobs, the walk down from the sling, rooftop flips, waving, kicking, throwing people, the grappling hook, stealing cars and refuelling are playable in 0.7. The rest are ideas for later versions. The game stays in the browser.

## Order of work

Keep the town the size it is while we get the everyday interactions right. A suggestion can stay on this list for several versions.

- **0.7, Handle with care.** The first two interrupted jobs are playable. Try the movers at number 16 and follow the glaziers to the racks in Premium Plaza. Use them to check what a nudge, a hard collision and a blocked route do to the next part of a job.
- **0.8 or later.** Refine how much force it takes to knock people and props over. Keep the lighter objects playful. A small step off a kerb should feel like a step.
- **0.9, 0.10 and beyond.** Build up the [lives of residents](city.md#residents-with-plans-of-their-own) in the existing town. Follow a whole day before adding a district. Pick from the other ideas below as the basics become reliable.

## Two street jobs in 0.7

Stand close enough to see both hands, interrupt the job halfway and stay to see what the crew does next. A player watching the whole time should be able to tell where every replacement came from.

- **Piano movers.** The rope runs through a pulley and six hands. Each mover plants both feet and pulls in turn. Knock one over and the others take the strain. When the last one lets go, the line falls and a hard landing smashes the piano. The loose parts and fallen rope stay until the town resets.
- **Glaziers.** The pair walk to Pane & Simple, open a door and lift a sheet together. They wait for a clear exit or try another entrance. A nudge rattles a rack and a hard blow can spill the glass. The shop holds four replacements. Once those are gone or the workshop is wrecked, the pair take a break.

Run `node tools/removals.mjs` and `node tools/glassworks.mjs` with the game running. Check the job, the interruption, the aftermath and the next town reset. Watch for supplies returning between turns of Five flings and for later accidents charged to the wrong person.

**Other street jobs.** Follow a crew from arrival to cleanup. Block its route or break its supplies and see how the crew changes its plans. Check that the player gets credit for trouble they caused only once.

**Daily routines, later.** Follow one worker from an upstairs apartment to work and back home. Reuse the glaziers’ ground-floor exit, add the stairs and let a closed door change the route. Then try the return trip. Keep the bigger city on hold while one person can still get stuck or disappear on the way home.

## The sling roof in 0.7

In **One fling**, get off the sling and follow the gold line to the pavement. Hold forward on the arrows for help through the turns. Stop, look around or sidestep to leave the line. The stairwell stays open in both directions. The roof has its own map and no inspection stamp.

With the game running, use `node tools/roof.mjs` for the manual round trip, `node tools/roof.mjs --follow` for the continuous walk down and `node tools/roof.mjs --interrupt` to check that the controls take over.

Face the street and take a few steps before jumping. A second Jump press starts a flip while there is room to finish it. Pull back on that press for a backflip. A completed turn, forward speed and level ground let Gary roll out of a long drop. A collision can still knock him into a tumble.

Run `node tools/flips.mjs 60` and repeat at 30 and 120. Check the turn against a normal jump, the view past the edge, both landing outcomes and the spin after hitting a windowsill. Use `node tools/springs.mjs` to check that a fresh tap flips and a held button only bounces.

## Meeting people in 0.7

Face a passer-by and press **H** or click the left stick. Watch them look up and wave with their free hand, then go back to what they were doing. A pane of glass lets them see you. A closed door blocks the greeting.

Get within a step and press **X** or click the right stick for a front kick. The first obstacle stops the shoe. A passer-by can still dodge during the wind-up. On touch, **Wave** and **Kick** appear in sight and in reach respectively. The stick clicks still control lights and camera in a car.

Run `node tools/neighbours.mjs 60` at 30, 60 and 120 Hz. Check the greeting, a miss, an interruption, a walk-up and a single hit with the controller and touch buttons. Use `test/wave.test.ts` and `test/front-kick.test.ts` for sight lines, barriers and shoe contact.

Approach a standing neighbour. **G** or the left trigger picks them up or sets them down. **Q**, left click or the left bumper throws them. On touch, **Pick up** changes to **Set down** and **Smack** becomes **Throw**. A heavy neighbour stays on the ground as the player strains. Leave seated passengers and workers on a job to their own routines.

Run `node tools/carry.mjs 60` at 30, 60 and 120 Hz. Test the grip, a narrow door, a stumble, a safe set-down and a throw through the Suits You window. Run `node tools/carry.mjs 60 --stairs` for all four flights from the roof. Use `test/carry-person.test.ts` to check the physics of the throw and the space for both feet.

## The grappling hook in 0.7

Equip it on foot with **Z**, a tap on D-pad Up or **Hook**. Aim near the roof of Clod Mutual HQ for **Ledge**. Press **Q** to climb. **E** switches between swinging and reeling in. Steer across the line and press **Q** to release or **Space** to jump off. The walking capsule has to clear the parapet.

Pin a parked car with **E**. Pin a second one to pull them together. The 48 metre limit applies to the cast and to the span between pins. Stowing keeps completed pairs. **X** cuts the newest while equipped. A fourth tether frees the oldest. Pulling out a support, rounding a wall or overloading a line can break it.

Run `node tools/grapple.mjs 60` at 30, 60 and 120 Hz for keyboard, mouse, controller and touch. Check a low shot, a swinging release, a roof landing, a shop window, a ride on the tram, a knockdown and two linked cars. Use `test/grapple.test.ts` for falling slabs, rotating loads, moving anchors, clearance, slack and reuse of a body.

## Stealing a car in 0.7

Wait for traffic to stop. Stand at the driver’s handle and hold **E** or tap it twice. Gary opens the door and makes room for the driver to step out and protest. The same car keeps its passengers, broken glass, dents and lights. After you park, you can get back in until the town resets.

Run `node tools/steal.mjs 60` at 30, 60 and 120 Hz. Check moving and reversing cars, blocked exits, cancellation, a crash during the exchange and a second drive. The same tank and fuel level survive the handoff and re-entry.

## Cars and fuel stations in 0.7

On foot, tap **B** beside a stopped car to try a handle without getting in. Check that each pane follows its door, right down to the wiper on the back window. Walk around the car to inspect the engine and boot. The panel vans have two cargo doors and a radiator behind a service flap.

A parked car offers the seat by the handle. **B** moves to the next free seat at a stop, or use **1** through **4**. Leave the other passengers where they are. In traffic, take a stopped car through the driver’s door first.

**M → Fuel** marks the centre lane at Pump & Circumstance. Cars and vans can run dry, coast and be pushed over the kerb. Get out and take the nozzle from the suggested pump to the driver’s rear wing. The hose has a limited reach. Shutoff leaves the nozzle in hand until you walk back to its rack and tap **E**. Partial fills stay with the car, including after theft. A flatbed gives a stranded driver another way out.

Tap **Q** with the nozzle to start or stop pouring. Press **X** beside wet fuel to crouch and try the pocket lighter. A failed draw leaves the trail wet for another try. Fire follows connected trails, including forks, until it reaches a gap or a spent patch. A pump or car in its path can start a chain reaction. The trail stays on the ground after hang-up until the town resets.

Pulling outwards against a taut hose snaps the nozzle off. The loose hose sprays fuel until its pump breaks or the town resets. An intact pump can still fill a car beside a broken one.

Check `tools/breakaway.mjs`, `tools/fuel.mjs`, `tools/fuel-map.mjs`, `tools/push-car.mjs`, `tools/refuel.mjs` and `tools/fuel-trail.mjs` at 30, 60 and 120 Hz. Try hills, broken pumps, a taut hose, a car moving mid-fill and another crossing a burning trail.

## Later vehicle ideas

- **Severe frontal crashes.** In 0.6 a rollover keeps the driver seated. They can climb out of a clear door or call a tow. Explore a separate outcome for an exceptional head-on impact. Only let the driver go through the windscreen if the glass breaks and the body has a clear path. Show the whole movement from seat to landing and give the player a way to recover. Test gentle bumps, side impacts, rolls and obstructed exits to keep ordinary crashes predictable.

## Stunts and a tuning shop

**Roll off an edge.** Give the west stunt strip an optional raised edge alongside the straight jump. A driver who clips it with the wheels on one side can launch into a barrel roll. Keep the existing straight approach and distance challenge. Begin in `src/world/runway.ts` and `src/world/stunts.ts` near the lip at `x = -104.7, z = -57`.

Track rotation about the car's own forward axis between takeoff and landing. Count a full turn in one direction and pay once for a controlled wheels-down landing. Compare the same approach at 30, 60 and 120 Hz. Try a half turn onto the roof, a flat spin, a kerb and a drain. Keep Gary in the seat through every roll and the climb-out option available after a wreck settles.

**Build a car.** Try a separate tuning bay beside Rear End Repairs at `x = -30, z = 78.25`. Keep the blue service lift free for repairs and the tow truck. Roll into the tuning bay, park and choose to open the shop. Show the actual car, let the player turn the view and preview paint, rims, spoilers and engines. Compare acceleration, top speed and price with the fitted parts. Show the player's speed units and money left. Cancel restores the car. Confirm charges once.

- Save purchases and fitted parts against a stable car identity. Two identical hatchbacks can have different engines. Leave the shared `MOTORS` definitions alone.
- Check full door travel, wheel steering, detached rims, spoiler damage, repairs and save reload. A repair should restore the parts the player bought.
- Start with optional nitrous on the Hot hatch and Stunt double. Give it a finite supply, a visible burst, a refill at the shop and a gauge only while driving an equipped car. Try a straight run, a mid-corner burst and a damaged engine. Keep steering, braking and the horn available on every device.

## The construction site

Workers build during the day and down tools at night. Leave the partially built structure and equipment where the shift ended. Give the player a way into the crane, a view of the hook and controls to turn, lift and lower it. Hook a giant bowling ball, let it swing into the building and release it. The ball should keep its momentum. Let the struck wall give way where it was hit, with a sound and a visible consequence. Try a second swing through the new opening.

## A small surface experiment

[GroundsJS](https://github.com/maxliebscher/groundsjs) has 58 procedural surfaces for Three.js. Its WebGL entry supports the version this game uses. Try a short stretch of snowy pavement beside a muddy wheel track. Compare the results with `src/world/footprints.ts` and `src/world/tracks.ts`. Check that the player's soles, tyre marks, wetness and sounds agree. Keep fine stone relief out of the vehicle collision surface so a seam cannot launch a car.

The library recommends roughly 40 × 40 m or less per static patch. Its moving field keeps a limited history of tracks. Check the look, phone frame time, load cost and offline file size before adopting it. If we ship it, include its Apache 2.0 licence and NOTICE credit. Its demo images and film have separate terms.

## A bigger city, later

See [A first neighbourhood across the river](city.md) for the district sketch, traffic signals, police station, school and a trip the player can follow from home to work.

Keep Lower Premium's scale, colours, road rules, trees, original buildings and destructible interiors. Explore importing street and block outlines from a suitably licensed source and generating a small playable district from them. Check crossings, traffic, door access, jobs, parks and places to go before adding more streets. Measure load time and frame time on a phone.

Start with the river crossing in the reference image. A bridge joins two different street grids, with paths along the banks and a choice of approaches. Try it with a pedestrian route, a taxi fare and a ferry stop. The image credits include OpenStreetMap and Overture Maps. Check the licence and attribution of each data source before using it.

Revisit [This Little Planet's first-light tour](https://karimbeyrouti.github.io/this-little-planet/?spin=1&tour=first-light) for ideas about revealing the city from above and moving between landmarks. Decide what helps players find activities before changing the map.
