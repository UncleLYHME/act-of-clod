export interface Note { kind: 'new' | 'better' | 'fixed'; text: string }
export interface Release {
  /** As on screen: the one in package.json, without a trailing `.0`. */
  version: string
  /** Year, month, day. */
  date: string
  title: string
  notes: readonly Note[]
}

/** What players are told about each version, newest first. The newest has to be the one in package.json; test/releases.test.ts checks. */
export const RELEASES: readonly [Release, ...Release[]] = [
  {
    version: '0.7', date: '2026-12-31', title: 'Handle with care',
    notes: [
      { kind: 'new', text: 'Cross one of three bridges to the East Bank. Press M and choose City to search 674 new addresses, from a loading bay at Port Excess to the houses in Ladd’s Gardens.' },
      { kind: 'new', text: 'Borrow a book at 632 Alder, ring the school bell, try the badge quiz at the precinct or play four in a row at Grand Square. Try E when you’re close enough to reach.' },
      { kind: 'new', text: 'Ride the Morrison line over the river. Change at Grand Square or Pine Park to head north or south. Look for a lift and choose a direction at the gate.' },
      { kind: 'new', text: 'Take a taxi fare across town, sell ice cream at the park or collect the mail. Jobs have three rounds each. The first still earns your stamp.' },
      { kind: 'new', text: 'Ride the water taxi to the market, load the barge with the quay crane or follow the orange trail up Clod Peak.' },
      { kind: 'better', text: 'Find fuel at 12 stations and repairs at 11 garages. The map shortcuts look on your side of the river. Watch for traffic lights and press the button at school crossings.' },
      { kind: 'new', text: 'Choose Tune on the map and park on the gold circle at Clod Customs. Press Q to try paint, rims, spoilers and a faster engine. Parts stay with the car.' },
      { kind: 'new', text: 'Bring the red Hot hatch or the striped Stunt double to Clod Customs for a nitrous kit. Hold N to boost. The bottle lasts five seconds. Return to the Boost tab for a refill.' },
      { kind: 'new', text: 'Running low? Open the map with M and choose Fuel. Park between the pumps. Get out, tap E at the nozzle and tap E again at the gold cap. Walk it back to the same pump and tap E to hang it up.' },
      { kind: 'new', text: 'With the nozzle in hand, tap Q to pour a trail as you walk. Tap Q to stop, then X beside the trail to crouch and flick your lighter. Try again if it sputters out.' },
      { kind: 'new', text: 'Tap B beside a stopped car to open or close a door. Lift the hood to see the engine, check the trunk or look inside a delivery van.' },
      { kind: 'new', text: 'Choose a door to pick your seat. Tap B at a stop to move to the next empty seat, or press 1 to take the wheel.' },
      { kind: 'new', text: 'Pull too hard and the nozzle snaps off. The loose hose keeps spraying. Watch where you point that lighter.' },
      { kind: 'new', text: 'Run dry and you can push. Tap E behind the car, steer with WASD and brake with Space. Too far to walk? Call a tow for a quarter tank.' },
      { kind: 'new', text: 'Wait for a car to stop. Hold E or tap twice at the driver’s door to steal it. The driver has a few things to say about that.' },
      { kind: 'new', text: 'Press Z on foot for the grappling hook. Aim for a ledge and press Q to climb. Tap E on the way up to swing, then Space to jump off.' },
      { kind: 'new', text: 'Aim at a parked car and press E to pin it. Aim at another and press E to pull them together. Press X to cut the last cable.' },
      { kind: 'new', text: 'Press G to pick someone up. Aim and press Q to throw, or press G again to set them down. Some neighbours are a little too heavy.' },
      { kind: 'new', text: 'Press H on foot to wave. Catch someone’s eye and they might wave back, even through a shop window.' },
      { kind: 'new', text: 'Step close and press X to kick. A quick sidestep can leave you swinging at thin air.' },
      { kind: 'new', text: 'Step off the sling and follow the gold EXIT arrows through Clod Mutual HQ. You can walk all the way down to the street and back up.' },
      { kind: 'new', text: 'Tap Jump again in midair to flip. Hold back as you tap for a backflip. Take a running jump and land on clear pavement to roll out of a big drop.' },
      { kind: 'better', text: 'Look up outside Plaice Holder at number 16. Three movers brace their feet and pull a grand piano up an inch at a time.' },
      { kind: 'fixed', text: 'Smack the last mover holding the rope with Q and stand well back. A hard landing leaves the piano in pieces until the town resets.' },
      { kind: 'new', text: 'Break the glaziers’ pane and follow them to Pane & Simple on the west side of the square. Watch them lift a fresh sheet off the rack together.' },
      { kind: 'better', text: 'Block one door and the pair can try the other. There are four spare panes. When the racks are empty, it’s time for an early lunch.' },
    ],
  },
  {
    version: '0.6', date: '2026-12-29', title: 'Fare game',
    notes: [
      { kind: 'new', text: 'Lower Premium has tripled in size. Open Places on the map to find 24 activities, from the harbour ferry to Folly Fair.' },
      { kind: 'new', text: 'Pick up a taxi fare with a honk at a yellow rank. Drive gently for a tip, or try delivering letters and ice cream.' },
      { kind: 'new', text: 'Smack a button, shake an apple loose or put both sauces on a hot dog. Jump on the bouncy castle to see over the walls.' },
      { kind: 'better', text: 'Try the hot hatch after the milk float. Each motor has its own sound, pulling power and top speed.' },
      { kind: 'better', text: 'Clip a wall at speed and a wheel can go on without you. Bumpers hang by one end, glass cracks and damaged engines smoke.' },
      { kind: 'new', text: 'Brake between the blue posts at Rear End Repairs. Stranded? Call a tow for a free ride to the workshop.' },
      { kind: 'new', text: 'Switch to the driver’s seat, check the mirrors and turn on the headlights. In the cold you can see the exhaust drift away.' },
      { kind: 'better', text: 'Roll the car and you stay in your seat. Climb out through a clear door or call a tow. Knocked down by a motorist? Move or tap jump to spring back up.' },
      { kind: 'fixed', text: 'Roll over kerbs and drains without taking off. Step over TNT cables. A melon can break a greenhouse pane. Gary can take the frame with him.' },
    ],
  },
  {
    version: '0.5', date: '2026-12-27', title: 'After you',
    notes: [
      { kind: 'new', text: 'Walk up to a door and Gary works the handle. Choose Open to peek inside, then Close to pull it shut. Running still gets you through the expensive way.' },
      { kind: 'new', text: 'Open a parked car, swing your legs in and shut the door behind you. The van has a sliding step and a grab rail.' },
      { kind: 'better', text: 'Gary swaps the briefcase between hands to reach a latch. Listen for the click as the handle turns.' },
      { kind: 'better', text: 'People step aside at entrances. A door waits for you to move before it swings shut.' },
      { kind: 'better', text: 'The bees upstairs are coming and going. Knock over their hive and you’ll hear about it.' },
      { kind: 'fixed', text: 'Empty cars no longer flash their brake or reversing lights when you give them a shove.' },
      { kind: 'fixed', text: 'Running pedestrians can no longer launch a van across the street and put it on your claim.' },
    ],
  },
  {
    version: '0.4', date: '2026-12-27', title: 'Watch your step',
    notes: [
      { kind: 'new', text: 'Splash through the fountain and look out for the ducklings. Upstairs, the fish have their own pool.' },
      { kind: 'better', text: 'Gary plants his feet, swings his case and rolls back onto his feet after a tumble. You can hear when the carpet runs out.' },
      { kind: 'better', text: 'Take the hatchback out in a storm. The wipers sweep, the tyres leave tracks and the shop lights shine on the road.' },
      { kind: 'better', text: 'Look in on the neighbours. There are new paintings, working ceiling fans and someone at the window.' },
      { kind: 'fixed', text: 'People give you room to set off and angry drivers get out of the doorway when the chase is over.' },
      { kind: 'fixed', text: 'The camera clears parked cars and stays with you when you back out of a narrow alley.' },
    ],
  },
  {
    version: '0.3', date: '2026-12-26', title: 'Mind the stairs',
    notes: [
      { kind: 'new', text: 'Pick Free roam to start beside a purple hatchback. Take the wheel or walk into the shop next door.' },
      { kind: 'new', text: 'Follow the halls and stairs to 924 rooms. Pin a door on the floor plan and get paid to inspect the whole building.' },
      { kind: 'new', text: 'Race four routes, ring the clock tower bell or try the high dive into the duck fountain.' },
      { kind: 'new', text: 'Replay your hardest knock on the claim form. Take your save to another browser in Settings.' },
      { kind: 'better', text: 'Wheels turn, brake lights work and wet roads take longer to stop on. Walking opens doors. Sprinting still sends the bill upstairs.' },
      { kind: 'better', text: 'Calm camera steadies the lights and the view. Adaptive graphics takes some detail off the far end of the street when things slow down.' },
      { kind: 'fixed', text: 'The stamp on the claim form now agrees with the money in your pocket.' },
    ],
  },
  {
    version: '0.2', date: '2026-12-24', title: 'That sounded expensive',
    notes: [
      { kind: 'better', text: 'The sling creaks as you pull. Everyone has a fresh way of screaming on the way out.' },
      { kind: 'better', text: 'You can hear the hinges rattle after you hit a door and the little bits of glass land after a window goes.' },
      { kind: 'better', text: 'Less wind in your ears and more room for the sound of money coming in, even when a whole street comes down.' },
    ],
  },
  {
    version: '0.1', date: '2026-12-23', title: 'You can get off now',
    notes: [
      { kind: 'new', text: 'Get off the sling and walk. Run, jump, barge through doors, throw yourself at things, ride on the tram. Everybody walks in their own way.' },
      { kind: 'new', text: 'Walk it off: after a fling, get up and carry on from where you landed.' },
      { kind: 'new', text: 'This page. A red dot by the version number means there is something on it you have not read.' },
      { kind: 'better', text: 'Damage pays about a quarter more.' },
      { kind: 'better', text: 'Secrets pay the moment you find them.' },
      { kind: 'better', text: 'Trampolines, the duck, the bouncy castle and clouds throw you up properly every time.' },
      { kind: 'fixed', text: 'You are no longer paid, or blamed, for accidents you had nothing to do with.' },
      { kind: 'fixed', text: 'Playing in two tabs no longer loses the progress of one of them.' },
    ],
  },
]
/** Whether there is anything to tell somebody who last read about version `read`. Not on the first day: then all of it is new. */
export const unread = (read: string, flings: number): boolean => flings > 0 && read !== RELEASES[0].version
