---
summary: East bank street data, bridge tests and future journeys for Lower Premium
read_when:
  - planning a bigger city, schools, suburbs, a police station or a jail
  - moving a train stop, lift, transfer or line
  - changing taxi ranks, ice cream bays or Air Mail collection routes
  - changing city traffic, pedestrian crossings, residents or duck routes
  - evaluating an imported street plan or changing city maps, search or directions
  - adjusting mountain collision, woodland planting or sight lines from Clod Peak
  - giving a resident a goal, a daily routine or a choice of routes
---

# Lower Premium across the river

The west end keeps its existing streets, saves and sling. The east bank uses street geometry from Portland, Oregon, chosen for its three bridgeheads, Sandy Boulevard and Ladd’s Addition. Buildings, props and uses of land are original. The imported lines are compressed for the game and are unsuitable for real navigation.

## Street data

The street database is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The dated extract in `src/world/city/portland.ts` is the input to the game. No service, map tile or external model is required at runtime. Keep the attribution and the downloadable street data together with the map when redistributing the game.

To refresh the data, export the following query from Overpass as JSON. Use a fresh scratch path and inspect the generated diff before replacing the checked-in extract.

```overpass
[out:json][timeout:18];
way["highway"~"^(primary|secondary|tertiary|unclassified|residential|living_street|trunk)$"](45.5017,-122.666,45.5265,-122.635);
out geom;
```

```sh
node tools/city-import.mjs /path/to/overpass.json > "$scratch/portland.ts"
diff -u src/world/city/portland.ts "$scratch/portland.ts"
```

The importer bins by street name, projects coordinates onto local axes, thins short blocks and snaps the observed intervals to the retained grid. It samples the Sandy diagonal and takes the outer ends of the two garden diagonals. `src/world/city/avenues.ts` joins the clipped perimeter, rounds the garden crossing, joins divided approaches and ties the three bridgeheads to the loop. The resulting centre lines supply the road paint, surface queries and route finder. Keep new roads inside the metre texture in `src/gfx/rain.ts`.

Run `node --test test/bridges.test.ts` after changing the grid or sky. With Vite on the usual loopback port, `BASE=http://127.0.0.1:5260 node tools/bridges.mjs` drives both ways and runs along both footways on all three spans.

## Reading rooms

Alder Street Library occupies the corner of 14th and Alder. The stacks, pendant lights, potted trees, ash surfaces and shared tables draw on photographs from [Oodi in Helsinki](https://oodihelsinki.fi/en/facilities/). The angled window grid, green reading area, service counter and yellow lights come from studying the [Seattle Central Library](https://www.spl.org/hours-and-locations/central-library).

For Dust Jacket Books and the other booksellers, compare the wall-to-wall shelves, dark teal and prints at [Mother Foucault’s Bookshop in Portland](https://www.motherfoucaultsbookshop.com/) with the warm wood, arched window and face-up display tables at [Daunt Books in Marylebone](https://dauntbooks.co.uk/shops/marylebone/). The game builds all models from its own geometry and palette. The photos stay out of the build.

## An activity at each address

Face a fitting and use **E**, the B button or the labelled touch button. The player walks the last step and reaches for the control. A clear view of the target is required until the hand touches it. **Q** doubles as the television remote from the sofa when both the sofa and television are intact. Each appliance has its own state during a visit to town. A full town reset clears it.

The public photographs below informed proportions, colours and layout. Every fitting is built from game geometry.

| Place | What to try | Reference |
| --- | --- | --- |
| Coffee house | Brew, wait for the stream to stop, then drink the espresso. | The slatted bar and pendants at [Coava](https://www.coavacoffee.com/locations) |
| Bakeshop | Bake a tray, then eat the rolls one at a time. | Menu boards and wood counters at [Grand Central Bakery](https://www.grandcentralbakery.com/all-locations) |
| Pharmacy | Check the meter with an uninjured character and again after a hard fall. A walk does not heal injuries. | The white aisles and timber at [Brooklyn Pharmacy](https://brooklynpharmacyrx.com/) |
| Flower shop | Turn on the tap, watch the shoot bloom, prune and try another colour. | The trailing greenery, pottery and sink at [Pistils Nursery](https://pistilsnursery.com/) |
| Record shop | Play the record and stop it, or wait for it to finish. | Red overhead panels, pendant bulbs, sleeve displays and bins at [Jackpot Records](https://jackpotrecords.com/pages/about-us) |
| Art supplies | Paint the river bridge, wash the easel and paint at a different time of day. | Studio worktables at [Radius](https://www.radiusstudio.org/) and sculpture displays at the [Portland Art Museum](https://www.portlandartmuseum.org/) |
| Grocer | Weigh the apples. Watch the needle change as each apple is eaten. | Colour bands and produce baskets at [Portland Farmers Market](https://www.portlandfarmersmarket.org/) |
| House | Sit down, watch the weather forecast and change channels for the derby. | Woven rugs and mushroom lamps at [Schoolhouse](https://www.schoolhouse.com/) |
| Office | Run the copier and pull out the jammed pages. | Group seating, prints, suspended lights and exposed ducts at [Kiln Portland](https://kiln.com/communities/portland/) |
| Freight shed | Start and stop the belt. Try putting something else on it once the load is off. | Timber crates and handling gear at the [Port of Portland](https://www.portofportland.com/Marine) |

### Public buildings

| Place | What to try | Photo studies |
| --- | --- | --- |
| Pine Park School | Walk the central hall from the park side through to the playing field side. Ring the bell, draw on the board, take a seat, find a book or spin the planets. | The timber entrance, brickwork, display boards and broad windows at [May Street](https://opsisarch.com/project/may-street-elementary-school/) and [McDaniel](https://opsisarch.com/project/portland-public-schools-mcdaniel-high-school/) |
| Alder Gallery | Start and stop the brass turntables, then sit and watch. Eight original prints surround the three moving sculptures. | Freestanding plinths and pale walls at the [Portland Art Museum](https://www.portlandartmuseum.org/) |
| City Hall | Ring the bronze bell outside. Take the microphone and watch the four votes come in. | The [Portland council chamber](https://www.portland.gov/council) inspired the timber wall, crest, monitors and lectern. The [welcome page](https://www.portland.gov/hello) shows the bell frame. |
| 15th Precinct | Stand by the green or red switch and press **E** to answer each question. Five right answers out of seven put a badge on the console until the town resets. | Timber, crest and blue band from [Albany](https://mackenzie.inc/project/albany-police-station), storage from [Molalla](https://mackenzie.inc/project/molalla-police-station) and the canopy at [Rockwood](https://mackenzie.inc/project/rockwood-public-safety-facility) |

Run `node --test test/{blocks,business,civic,reading,sitting}.test.ts` after rearranging furniture. These check every parcel for overlaps and trace a clear route to each fixture in each distinct layout. Use `node tools/business.mjs 60` and `node tools/civic.mjs 60` with the local dev server for the actual hand and camera. Pass 30 or 120 to check other input rates.

### Pine Park and Rose Circle

Walk south from the football pitch, through both doors at Pine Park School and across Stark. The west path leads to the pond and bandstand. The east path leads to the splash pad. Approach a picnic bench from the lawn. The side you use to get in is also the way out. At Rose Circle, the valve on the south side controls the fountain. A broken valve cuts off its own jets.

- [Laurelhurst Park](https://www.portland.gov/parks/laurelhurst-park) inspired the pond, green water and mixed tree canopy. The animal feeder scatters oats to the flock’s gathering point. Disturbing one bird leaves the others to swim.
- The frog arch and flower showers borrow their proportions from [Peninsula Park](https://www.portland.gov/parks/peninsula-park). The radial beds, formal paths and spray draw on photographs of the [rose garden](https://www.portland.gov/parks/peninsula-park-rose-garden).
- The park bandstand has open sides, a ribbed metal roof and lamps. The canopy shape takes a cue from the [Brighton Bandstand](https://www.brightonbandstand.co.uk/) masthead. The stage uses the town’s existing instruments and sound effects.

Run `node --test test/parks.test.ts` for collider clearances and interruption, then `node tools/parks.mjs 60` to walk through the school and try the seats, instruments, feeder and valves.

### Alder Street Market

Walk from 2nd to 3rd between Alder and Stark. The rows of white pop-up canopies, narrow aisles and overflowing displays draw on the [PSU Farmers Market](https://www.portlandfarmersmarket.org/psu/). Each tent keeps out rain. Use the counters, read either of the Book Cart’s books at a picnic table or play the B-Side record. The indoor shops and market have separate stock.

Run `node tools/farmers.mjs 60` to cross the market and try all six stalls. `node tools/market.mjs` checks the original fish market across town.

### Port Excess

Find the amber control stand under the crane south of Hawthorne Bridge. Use **E** to unload, stop, resume or reload. The spreader travels along the truss once the red container clears the stone wall. Leave something in the striped bay to stop the descent. The crane keeps the same load until a collision takes it off the lines. Knocking the controls loose disconnects the winch.

The portal legs, triangular truss, painted containers and loading apron draw on [Port of Portland marine terminal photos](https://www.portofportland.com/Marine). Run `node --test test/port.test.ts` with Rapier and `node tools/quay.mjs 60` to try it from the ground.

### West Bank and East Market

Follow the path east from the loop at z = −67 or head north from the market picnic tables. The orange buttons at both landings summon the water taxi. Step into the centre of the deck to leave. The boat will wait for a swimmer or a car in the channel. Sit down, get up midway or stay aboard for the return. The harbour ferry keeps its own route.

The canopy and open boarding edge draw on [Frog Ferry](https://www.frogferry.com/). The slim rails, trees and cycle parking follow Portland’s [Eastbank Esplanade](https://www.portland.gov/parks/eastbank-esplanade). Run `node --test test/{shuttle,crossing}.test.ts` and `node tools/shuttle.mjs 60` to check the calls, seats and both ramps.

### Grand Square

Between Grand and 6th, on the south side of Alder, follow the painted bridge to a public four-in-a-row board. Face the numbered rail from the brick steps. Press **E** in front of a button to play a column. Red goes first. Gold looks for a win or a block before building a line. After a win or draw, any button clears the board for the next game.

The fan of brick steps, cream columns and cast-iron signpost draw on photographs of [Pioneer Courthouse Square](https://www.portland.gov/parks/pioneer-courthouse-square) and [its public events](https://www.thesquarepdx.org/). Use `node --test test/{four,square}.test.ts` for the rules and all 48 seat approaches, then `node tools/square.mjs 60` to walk the stairs, play and clear the board.

### Petrol stations and garages

There are 11 through stations on the East Bank in addition to the pumps by the hotel. Drive in from either end. The pumps, hoses, sales and spills belong to that stop. Both halves of the canopy can come down. The beacons and coloured bands draw on photographs of [Tower Station](https://www.nps.gov/places/tower-station-and-u-drop-inn-cafe.htm) and [Soulsby Service Station](https://www.nps.gov/places/soulsby-service-station.htm). Ten more workshops join Rear End Repairs. Hold the handbrake on a lift for its crew to work on the car. A tow picks the nearest workshop on the same bank by straight-line distance when you call. Moving while the truck comes won't change where it's headed. Keep both drive aisles open when siting furniture, parking and vegetation.

Run `node --test test/depots.test.ts` for street coverage and clearance. Drive the new sites with `node tools/depots.mjs 60` and `node tools/garages.mjs 60`. Check the hotel with `node tools/refuel.mjs 60` and Rear End Repairs with `node tools/garage.mjs`.

### Front walks

[Irvington’s front gardens](https://www.irvingtonpdx.com/home-tour), [its historic streets](https://www.irvingtonpdx.com/our-history), [Belmont](https://belmontdistrict.org/) and [Coava’s cafés](https://coavacoffee.com/locations) informed the low fences, deep walks, porches, planting and tables on the pavement. Use **E** to take a local invitation out of a letterbox and **E** again to put it back. Each house keeps its own card. The message stays in the corner while you face the open box. At a bakery or coffee shop, approach a chair from the street and sit under the parasol.

Run `node --test test/frontages.test.ts` for clear paths through all the frontages, then `node tools/frontages.mjs 60` for a visit to a letterbox and a café.

### Street lamps, the long walk and parking

The river walk runs between the two ends of a 2.5 km woodland trail. Six shorter paths lead back to the grid, including Taylor at 28th. Leave open routes for both walkers and the workshop vans. The lamp and bin plans check the through path, crossings, forecourts and door approaches. Turn on night and rain to see bulbs, pools and reflections. The mural behind the old tunnel conceals both offstage lanes from the river.

A parked vehicle’s coordinates in millimetres form its saved tuning key. The easternmost bay needs seven digits. Leave these positions fixed when changing roads. A driver getting into an East Bank cab starts at the nearest waiting fare. Run `node --test test/verges.test.ts test/tuning.test.ts`, then `node tools/verges.mjs 60`, `node tools/parks.mjs 60` and `node tools/taxi.mjs` to check the real doors, the walk, lamps and fares.

### Clod Peak and the Cascade Range

Head south on 28th from East Burnside. Take the east path at (1064, −114), turn right at the forest walk and follow the orange blazes from (1098, −108). The switchbacks lead up to the lookout at (1228, −88). Sit on the bench for a view across the city. The climbing trail, distant peaks and loose trees are original models. The western ridges are painted behind the original studio skyline.

- [Mount Hood and the Gorge](https://traveloregon.com/places-to-go/regions/mt-hood-columbia-river-gorge/) informed the exposed rock and the broken snow line. [Forest Park](https://www.portland.gov/parks/forest-park) and [Oxbow Regional Park](https://www.oregonmetro.gov/parks/oxbow-regional-park) informed the deep fir and hemlock stands. The open grass comes from [Cooper Mountain](https://www.oregonmetro.gov/parks/cooper-mountain-nature-park). No photographs ship with the game.
- The terrain grid in `src/world/city/terrain.ts` supplies elevation to the renderer, Rapier, walking directions, contact shadows and tree roots. Each square is bisected along the same diagonal. Preserve the old limit used for parcel generation when widening the edge of the world.
- `wallPanels()` measures the perimeter at the base of the set. The plaster joints stay about 16 m apart as the wall curves. Fade the painted hills with the scene fog and keep the lamp aligned with the original sling. Check both with `node tools/e2e.mjs weather-ridge secret-sky secret-sun`.
- Run `node --test test/terrain.test.ts test/verges.test.ts test/bridges.test.ts`. Run `node tools/highlands.mjs 60` with the game running to climb, take a seat and walk down. Set `OUT` to a directory to see the views.

### The people on the East Bank

Street walkers choose turns at the next kerb. Their network connects the three bridges to the park and woodland paths. Staff come to the counter during opening hours, readers browse the shelves and more neighbours stay home on wet or cold days. The desk at the precinct stays staffed at night. An unoccupied shop can mean a shift ended, the floor is blocked or its employee is still in the player’s arms.

`Neighbourhood` reserves a consistent appearance per job during the outing. It reuses up to 26 bodies for staff and visitors and 40 for passers-by, independent of the older town. Preserve a player’s grip and check the floor before restarting anyone’s route after a fall. Long-distance commutes remain future work.

Run `node --test test/neighbourhood.test.ts test/pedestrians.test.ts` for the pavement links and `node tools/locals.mjs 60` for standing clearances, shift changes, a returned wave and carrying a member of staff.

### The elevated lines

Walk into a signed lift. Step off at the top and walk into the middle carriage. A train with no player aboard will answer a call from either landing. The direction posts on either side of the gate let you choose a terminus with Use. Walk across the yellow line to board, or sit on any free blue cushion. Stand with Use or a movement key. The doors stay open while you’re in the way.

Morrison crosses the river at Old Town and runs to East Woods. Take the stairs at Grand Square for the Grand line to North Quay or Division. At Pine Park, Twentieth runs between Flanders Heights and Grant Street. The garden railway and its whistle stay in the old town.

Pin one of the 20 platforms at 18 stations under **City → Trains**. The map follows your ride in gold. The compass points to the first lift, then to a direction post, an open gate or the transfer stairs. The line names and termini match the boards. A rider who stays seated past a stop keeps the pin. The directions use the next stop and the train's actual direction, including the automatic reversal at either end.

The [TriMet MAX boarding guide](https://trimet.org/howtoride/max.htm) and [light rail photos](https://trimet.org/max/) informed the platform edge, canopy, destination boards and poles inside the train. All models are original. The stop names and service are fictional.

Run `node --test test/urban-rail.test.ts test/rail-guide.test.ts` for all platform pairs, both directions and demand calls. Run `node tools/platforms.mjs 60` for all 20 lifts and the clearances along the track. `node tools/interurban.mjs 60` covers a seated river trip, a phone rotation and a change at Grand Square. `node tools/twentieth.mjs 60` covers both directions of the Pine Park stairs, moving inside the train and missing a stop before the turnaround at Grant Street.

### Jobs on both banks

Use the map to find a taxi, the red Air Mail van or the mint ice cream van. When you get in, the map shifts to the next stop. A pin you set elsewhere takes priority. Stop in range and press the horn. Each outing has three rounds per job, and the first round earns the original stamp.

- The four taxis share 12 ranks. Face the white arrows to put the passenger door by the pavement. The meter pays after each drop-off, with a $75 tip for a smooth ride. A new outing shuffles which passenger is heading where.
- The ice cream van has 12 pink bays and a serving hatch on each side. Work in any order. Four different customers earn $2,500.
- Follow the brass plates on 15 postboxes in order. Brake until the last letter lands. Five collections earn $2,500.

Check the clearances with `node --test test/city-work.test.ts test/taxi-boarding.test.ts`. Run `node tools/shifts.mjs 60` to try both East Bank cabs, serve at Splash Park and collect box 10. `node tools/taxi.mjs`, `node tools/ices.mjs` and `node tools/post.mjs` check every stop. To drive the routes, run `node tools/taxi-shift.mjs --drive`, `node tools/ices.mjs --drive` and `node tools/post.mjs --drive`. The long tests top up fuel between rounds.

### Traffic and school crossings

East Bank drivers choose a new turn at each junction. Follow one car to keep it in view. Cars outside the player's neighbourhood can leave the simulation when they are clear of the mirrors. A busy driver’s door or a vehicle the player has taken keeps its place. Time of day changes the number of drivers and rain slows them down.

The 23 signal junctions use the same cycle for lamps and traffic. A car waits for room on the far side and yields if the lights come down. Beside Pine Park School the two crossings on Pine and Stark each have a button on both kerbs. Use **E** to request a crossing, wait for the walking figure and walk between the stripes. Pedestrians can make their own requests. The red light holds for a player still in the road.

Use `node --test test/regional.test.ts test/streets.test.ts` to check turning space and lamp phases. Run `node tools/regional.mjs 60` for traffic, school calls and a stopped car changing hands. Check the old town with `node tools/right-of-way.mjs` and `node tools/steal.mjs 60`.

### Finding a destination

Open **M → City**, or tap the pocket map. Use **Here** to find the player and **Fit** for an overview. Drag, pinch, use the wheel or tap an empty street to zoom in. Search across both banks by shop name, type of work, street or district. Try `books`, `632 Alder` or `1 Backlash Lane`. Select a roof or its door at street scale. On a controller the bumpers switch sheets, the direction pad moves between buttons and A chooses a destination.

The 674 new addresses are separate from the original 24 inspections and 924 rooms. Search returns the original inspection record for an Old Town shop. Fit the same nameplate and address to the building and the map using `src/world/city/listings.ts`. Ground floors in the new district are furnished and playable. The upper windows are façades.

The map uses the real service lanes, lift entrances, taxi ranks, serving bays and postboxes. A dotted path is a walk. A solid line is a drive. The list estimates distances until a preview or pin requests a street route. A broken group of pumps closes just that station. The **Data** link saves the street extract and its licence, even in the offline game.

Behind the Old Town terraces, a walker can stand in a gap too narrow for the metre grid. If the first mapped square is over 1.6 m away, `Itinerary.find` checks that approach with the walking capsule and tries another way out if fixed scenery blocks it. Keep the walker's height in the starting point. Leave climbs to the terrain grid because a horizontal sweep hits the rising ground. Run `node tools/terraces.mjs` for both alcoves and the paths around the wooden supports.

Check lookup and route selection with `node --test test/city-map.test.ts test/itinerary.test.ts`. Run `node tools/city-map.mjs 60` for the loaded street survey, touch, keyboard, controller, station closures and small displays. Run `node tools/service-lanes.mjs 60` for the 42 approaches. Pass stop indices after the frame rate for selected sites. Fuel stations come first, then garages.

## Future journeys

The [activity list](roadmap.md) tracks later resident simulation work.

Start with one trip. Follow the baker from a house across the river to Crumbs at 3 Excess Avenue. Anyone who stays with the baker should see them come out of a front door, get into a particular car, stop at the lights, cross the bridge, park, enter the shop and get to work. Try the same trip after knocking down a signal or blocking the bridge.

### Residents with plans of their own

The 0.7 glaziers already keep an errand after a fall. In `src/life/exit.ts`, a worker inside a ground-floor room can find the handle, go round furniture and use the hall to reach the pavement. In `src/life/collection.ts`, a blocked door can change the plan. Keep those behaviours when adding stairs and a return journey. The current route covers the ground floor only.

Follow one resident between the two banks before extending the simulation to everyone. Give them a home upstairs, a bed, a workplace, a particular car and a reason to leave. Keep their identity, possessions, commitments and memories when the camera turns away. Let the player recognise the same neighbour by their face, clothes and habits.

1. **Choose what matters now.** Sleep, work, errands, curiosity and trouble compete for time. A rested neighbour with time to spare might explore, visit a stall or stop to watch a piano fall. A late one takes the shortest safe route. Remember the distraction so the same crowd doesn't gather again every few seconds.
2. **Plan a journey.** Look for passable paths between rooms, stairs, both sides of a doorway, pavement, parking bays and roads. Share doors, seats and supplies. Two people wanting one car must settle who gets it. Check the next step against the actual street, including a player standing in the way.
3. **Let the player interfere.** Follow a neighbour down the stairs and close the door behind them. They can turn the handle, wait, try another entrance or change plans. Block the route to work or take their car. See the same person choose to walk, look for a ride or go back inside. Keep the old goal until there's a reason to change it.
4. **Come home.** Park the same car, go upstairs, open the flat, close the door, reach the bed, put the light out and sleep. A blocked staircase, displaced bed or missing wall calls for a new decision. At night workers leave the crane where they stopped. The next shift inherits that site.
5. **Vary the day.** Give each new town a seed and each resident their own preferences, starting conditions and choices among good options. Let decisions alter other people's options. Keep a way to replay a particular seed and inputs in tests. The same street should tell different stories on different visits without random jumps in the middle of a job.

Use the existing street walkers, resident poses, clock, weather, traffic and physical doors. Let distant people take less frequent turns while keeping their progress. A trip should take the same time whether the player follows on foot or drives ahead. Compare a quiet run with a blocked door, then watch the first trip back after the blockage clears.

### Original planning sketch

The first sketch put a single bridge between the old loop and a school. It records the ideas for resident journeys, including places still on the roadmap. Use **M → City → Fit** for the playable layout.

```text
                     Clod Harbour and Market Quay
                               |          freight yard ==== river mouth
       North Fields -------- Town Hall         |                |
                               |               |          riverside path
       stunt strip       clock tower      police station        |        pond and wetlands
            |   glassworks--Premium Plaza      |                |               |
        west loop ------ tram crossing ---- east loop ====== bridge ===== school crossing
            |                  |               |                |               |
            |                Crumbs            |           ferry landing ---- local shops
            |             Excess Avenue        |                |               |
     Rear End Repairs --- Clod Mutual HQ -- gardens        playing field --- homes and lanes
            |                  |
       tuning bay -------- Folly Fair
```

In 0.7 the sling is still at HQ. The original road loop runs along x = ±81 between z = −148 and 108. The tram crosses at z = −8. Burnside, Morrison and Hawthorne bridges carry cars and pedestrians at z = −148, 14 and 108. The elevated Morrison line crosses above the middle bridge, with transfers at Grand Square and Pine Park. The water taxi runs between West Bank and East Market.

### Ideas for future journeys

| District | What brings people here | What a player can do |
| --- | --- | --- |
| Excess Avenue and Premium Plaza | Shops open onto the pavement. Office tenants use a signed lobby. Flats above have a separate way home. | Take stairs from a bakery to the flats, deliver a parcel, track a worker to their floor or walk down from the sling roof. |
| Eastern suburbs | Houses have front doors, paths, gardens, driveways and a nearby corner shop. Short lanes lead to the school, park and bridge. | Mow a garden, take a shortcut on foot or race the morning traffic across the river. |
| School and playing field | A school entrance faces a wide pavement with a drop-off bay, a bus stop and a crossing. The rear gate serves the field. | Press the crossing button, walk through the school, play on the field and see the gates close after hours. |
| River park | A pond, reeds and an island give the ducks a home and a destination. The family crosses a slow park road on its way to the water. | Follow the ducklings to the pond, wait for a ferry or walk a continuous path under the bridge. |
| Harbour and works | The existing market and ferry keep their public waterfront. Freight uses a separate yard and a truck route to the glassworks and construction site. | Follow a shipment, see the glaziers take a pane from stock or use the crane after the crew goes home. |
| Civic block | Town Hall, a police station and a courthouse share a square. The public entrance, vehicle yard and cell block have separate doors. | Take a quiz at the front desk, follow a patrol or play through booking, a cell, a timed release and a walk back to the street. |
| Workshop road | Repairs, a fuel station and a tuning shop have distinct entrances. Tow trucks need room to load and turn. | Push an empty car to a pump, try a spoiler or take a tuned car to the west stunt strip. |

For the first commute, choose the baker’s house, school crossing, bridge and bakery. Walk both pavements and drive the route both ways before expanding the grid. Every new block should have a destination, a reason for someone to travel there and a consequence the player can interrupt.

### Follow the baker

1. **Leave home.** Start in a particular kitchen. Walk to the driveway and use the driver's door. Keep the same resident and car through the trip. If the player took the car, walk to the tram instead.
2. **Wait at the school.** The pedestrian button requests a crossing. Approaching cars brake before the line and queue behind the first car. Give anyone already crossing time to reach the other pavement. A car with no space on the far side waits outside the junction.
3. **Cross the river.** Protect the tram's path through the junction. A broken signal calls for drivers to slow down, yield and take turns. If the bridge is blocked, wait, turn back or park and continue on foot by ferry. Keep the parked car where it was left.
4. **Open Crumbs.** Park in the service lane, use the rear door, carry a tray through the kitchen and put it in the window. After a broken window, a glazier needs an intact pane from the workshop. If the building has fallen, the baker cannot walk into a missing kitchen.
5. **Go home.** Close the shop, retrieve the same car and return by a passable route. Use the selected day or night setting for the first version. If shifts later change during play, let the current trip finish before starting another.

The player can interrupt any leg. Preserve the destination, possessions and damage when a resident goes off camera. Follow one person without cuts, then drive ahead and watch them arrive. A blocked door, a stolen car or an arrest needs a visible way forward. Always leave a way out of the jail, even when debris blocks the normal exit.

### Build on the existing town

- **Street geometry.** Use `src/world/layout.ts` and `src/world/streets/plan.ts`. Keep lane widths, kerbs, trees, signage and the town's hand-painted look. The new street segments live in `src/world/city/avenues.ts`. Keep the licence and attribution with the input data. See the [map and camera references](roadmap.md#the-east-bank-in-07).
- **Traffic.** Keep the west-side tram checks in `src/life/traffic.ts`. East Bank drivers use `src/life/regional.ts` and the same signal phases as the lamps in `src/world/city/lights.ts`. Move the route in `src/life/happenings/ducks.ts` to the park when there is a pond to reach.
- **Buildings.** Extend `src/world/plans.ts` and `src/world/rooms/deal.ts` with a purpose for each floor. Give each tenant an entrance, a route and rooms that fit the job. Preserve the 24 addresses and 924 inspectable rooms from 0.6. Old inspection records use the building name and room number joined by `#`. Map old keys explicitly if either changes.
- **Scale.** Start by measuring the current phone frame time, memory and load time. Test the busiest crossing, a damaged building and the long view from the bridge. Keep distant activity cheap while preserving where people and vehicles are going. Check the small map, route pins, low graphics and the offline build before extending the next street.
