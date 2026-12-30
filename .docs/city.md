---
summary: A proposal for growing Lower Premium around a river crossing and a trip the player can follow
read_when:
  - planning a bigger city, schools, suburbs, a police station or a jail
  - changing city traffic, pedestrian crossings, residents or duck routes
  - evaluating an imported street plan
---

# A first neighbourhood across the river

This is a possible direction after 0.6. The [activity list](roadmap.md) keeps the smaller jobs, including the piano and the glass workshop, ahead of this project.

Start with one trip. Follow the baker from a house across the river to Crumbs at 3 Excess Avenue. Anyone who stays with the baker should see them come out of a front door, get into a particular car, stop at the lights, cross the bridge, park, enter the shop and get to work. Try the same trip after knocking down a signal or blocking the bridge.

## A sketch of the streets

North is up. The left bank keeps the playable centre. The river and everything east of it are proposed additions. The lines show which streets connect.

```text
                     Clod Harbour and Market Quay
                               |          freight yard ==== river mouth
       North Fields -------- Town Hall         |                |
                               |               |          riverside path
       stunt strip       clock tower      police station        |        pond and wetlands
            |            Premium Plaza         |                |               |
        west loop ------ tram crossing ---- east loop ====== bridge ===== school crossing
            |                  |               |                |               |
            |                Crumbs        glassworks      ferry landing ---- local shops
            |             Excess Avenue        |                |               |
     Rear End Repairs --- Clod Mutual HQ -- gardens        playing field --- homes and lanes
            |                  |
       tuning bay -------- Folly Fair
```

Keep the sling at HQ and the existing downtown blocks. The current loop runs along x = ±81 between z = −148 and 108. The tram crosses at z = −8. Start the bridge approach east of the loop, beyond the car wash and the old play boundary. Survey the approaches on foot and from the driver's seat. Give each bank a way down from the bridge and leave headroom for boats.

## Give each street a reason to exist

| District | What brings people here | What a player can do |
| --- | --- | --- |
| Excess Avenue and Premium Plaza | Shops open onto the pavement. Office tenants use a signed lobby. Flats above have a separate way home. | Take stairs from a bakery to the flats, deliver a parcel, track a worker to their floor or walk down from the sling roof. |
| Eastern suburbs | Houses have front doors, paths, gardens, driveways and a nearby corner shop. Short lanes lead to the school, park and bridge. | Mow a garden, take a shortcut on foot or race the morning traffic across the river. |
| School and playing field | A school entrance faces a wide pavement with a drop-off bay, a bus stop and a crossing. The rear gate serves the field. | Press the crossing button, walk through the school, play on the field and see the gates close after hours. |
| River park | A pond, reeds and an island give the ducks a home and a destination. The family crosses a slow park road on its way to the water. | Follow the ducklings to the pond, wait for a ferry or walk a continuous path under the bridge. |
| Harbour and works | The existing market and ferry keep their public waterfront. Freight uses a separate yard and a truck route to the glassworks and construction site. | Follow a shipment, see the glaziers take a pane from stock or use the crane after the crew goes home. |
| Civic block | Town Hall, a police station and a courthouse share a square. The public entrance, vehicle yard and cell block have separate doors. | Take a quiz at the front desk, follow a patrol or play through booking, a cell, a timed release and a walk back to the street. |
| Workshop road | Repairs, a fuel station and a tuning shop have distinct entrances. Tow trucks need room to load and turn. | Push an empty car to a pump, try a spoiler or take a tuned car to the west stunt strip. |

For a first build, choose the baker's house, school crossing, bridge and bakery. Walk both pavements and drive the route both ways before expanding the grid. Every new block should have a destination, a reason for someone to travel there and a consequence the player can interrupt.

## Follow the baker

1. **Leave home.** Start in a particular kitchen. Walk to the driveway and use the driver's door. Keep the same resident and car through the trip. If the player took the car, walk to the tram instead.
2. **Wait at the school.** The pedestrian button requests a crossing. Approaching cars brake before the line and queue behind the first car. Give anyone already crossing time to reach the other pavement. A car with no space on the far side waits outside the junction.
3. **Cross the river.** Protect the tram's path through the junction. A broken signal calls for drivers to slow down, yield and take turns. If the bridge is blocked, wait, turn back or park and continue on foot by ferry. Keep the parked car where it was left.
4. **Open Crumbs.** Park in the service lane, use the rear door, carry a tray through the kitchen and put it in the window. After a broken window, a glazier needs an intact pane from the workshop. If the building has fallen, the baker cannot walk into a missing kitchen.
5. **Go home.** Close the shop, retrieve the same car and return by a passable route. Use the selected day or night setting for the first version. If shifts later change during play, let the current trip finish before starting another.

The player can interrupt any leg. Preserve the destination, possessions and damage when a resident goes off camera. Follow one person without cuts, then drive ahead and watch them arrive. A blocked door, a stolen car or an arrest needs a visible way forward. Always leave a way out of the jail, even when debris blocks the normal exit.

## Build on the existing town

- **Street geometry.** Use `src/world/layout.ts` and `src/world/streets/plan.ts`. Keep lane widths, kerbs, trees, signage and the town's hand-painted look. If testing map data, try a small licensed sample of centre lines and blocks first. Keep the input licence and attribution with it. See the [map and camera references](roadmap.md#a-bigger-city-later).
- **Traffic.** Connect `src/life/roads.ts`, `traffic.ts` and `fleet.ts` to the same stop lines and phases that draw the lamps in `src/world/crossings.ts`. Keep the existing pedestrian buttons and tram checks. Move the route in `src/life/happenings/ducks.ts` to the park when there is a pond to reach.
- **Buildings.** Extend `src/world/plans.ts` and `src/world/rooms/deal.ts` with a purpose for each floor. Give each tenant an entrance, a route and rooms that fit the job. Preserve the 24 addresses and 924 inspectable rooms from 0.6. Old inspection records use the building name and room number joined by `#`. Map old keys explicitly if either changes.
- **Scale.** Start by measuring the current phone frame time, memory and load time. Test the busiest crossing, a damaged building and the long view from the bridge. Keep distant activity cheap while preserving where people and vehicles are going. Check the small map, route pins, low graphics and the offline build before extending the next street.
