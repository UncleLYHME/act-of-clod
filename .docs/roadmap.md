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

These are ideas to choose from for 0.7 and later. Keep 0.6 as a playable stopping point. The game stays in the browser.

## Order of work

Keep the town the size it is while we get the everyday interactions right. A suggestion can stay on this list for several versions.

- **0.7.** Follow the movers and the glaziers through one interrupted job. Make an ordinary street prop take a believable amount of force. A nudge can rattle a rack, a collision can topple it and a missing pane should stay missing.
- **0.8 or later.** Try controlled flips off a roof, a roll on landing and a recovery you can steer. A small step off a kerb should feel like a step. On a long fall, let the takeoff, air time, rotation and landing surface decide whether Gary lands on his feet or tumbles. Keep ragdoll impacts for an uncontrolled landing.
- **0.9, 0.10 and beyond.** Build up the [lives of residents](city.md#residents-with-plans-of-their-own) in the existing town. Follow a whole day before adding a district. Pick from the other ideas below as the basics become reliable.

## Make the street acts believable first

Start with the piano. Stand close enough to see both hands, interrupt the job halfway and stay to see what the crew does next. A player watching the whole time should be able to tell where every replacement came from.

- **Piano movers.** Run the rope over a pulley into both hands of each mover, clear of faces and bodies. Plant their feet, lean back and stagger their pulls. The piano should rise on the pull and settle as they change grip. Knock one mover over and the others take the strain. Knock down the last one and the rope goes slack. A hard landing should smash the piano into visible pieces with a matching sound. Leave the broken load and fallen rope alone until the town resets. Nobody runs back to grab a freshly grown rope.
- **Bell tower glaziers.** Give the pair a workshop with visible racks of glass. After a break, let them recover, walk through its door and take one sheet from a rack together. Follow their hands and the pane all the way back out. If the door is blocked, the workshop is destroyed or the rack is empty, they need another plan or a break. A new pane should never appear in the street.
- **Other events.** Follow each crew from arrival to cleanup. Watch again after blocking the route, hitting the workers or smashing the supply. Keep consequences through a continuous walk and between turns of Five flings. Check that the player gets credit for trouble they caused, once.

Start in `src/life/hoist.ts` and `src/life/glaziers.ts`. Revisit the timed replacement assertions in `tools/cases/life.mjs` alongside those changes. Film the hands, the failure, the aftermath and the first job after a town reset.

## Things to try on foot

- **From the roof to the street.** Give the sling roof a visible walkway, landings and stairs down through HQ. Walk the entire route in both directions, including the doors, without jumping, falling or teleporting. Check the camera on the return trip.
- **Wave and kick.** Wave to someone in sight and let them notice and wave back. Give kicks their own wind-up, foot contact and recovery so they feel different from a smack. Check a miss, a hit and a person just behind a wall.
- **Pick someone up.** Reach, lift, carry and set down a smaller person. Make the effort visible. Some people should be too heavy. They stay grounded while the player strains and lets go. Try stairs, a narrow doorway and a stumble while carrying.
- **Grappling hook.** Aim at a visible anchor, cast a hook, feel the line take the weight, reel in, swing and release with momentum. Try a moving anchor and one that breaks away. Check corners so neither the line nor the player cuts through walls.

Give each action a discoverable keyboard, controller and touch control. Keep the existing door, driving and smack controls usable in a crowd.

## Cars and fuel stations

- **Severe frontal crashes.** In 0.6 a rollover keeps the driver seated. They can climb out of a clear door or call a tow. Explore a separate outcome for an exceptional head-on impact. Only let the driver go through the windscreen if the glass breaks and the body has a clear path. Show the whole movement from seat to landing and give the player a way to recover. Test gentle bumps, side impacts, rolls and obstructed exits to keep ordinary crashes predictable.
- **Take an occupied car.** Approach the driver's handle when traffic has stopped. Show the driver leaving and reacting, then use the existing boarding animation. Transfer control of the same car with its damage, lamps and fuel intact. Keep moving traffic out of reach and prevent the old driver taking control back mid-drive.
- **Run out of fuel.** Track fuel per vehicle, show a low gauge and let an empty car coast to a halt. The driver can get out, brace against the car and push it to a station. Check slopes, steering and braking. Mark pumps on the map and leave a way to recover a stranded vehicle.
- **Fill up by hand.** Walk to a pump, lift the nozzle from its cradle and bring it to the car's filler. The hose follows and has a limited reach. Show fuel going into that car, stop when full and return the nozzle. Try walking away, switching cars and interrupting a fill.
- **Make mischief.** Let a player draw a visible fuel trail on the ground with the nozzle. In the game, a spark can run along a connected trail and set off a chain reaction. Stop at gaps and spent patches. Reuse the fuse effects and damage attribution, cap the amount of active trail and clear it on town reset.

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
