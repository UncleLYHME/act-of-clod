# Act of Clod

**Get thrown at a town. Bill it.**

[**Play it in your browser**](https://clod.unclelyh.me). Nothing to install. Works with a mouse and keyboard, a controller or a phone.

![A hotel coming down, one room at a time, while the bill goes up](docs/crumble.jpg)

You work for an insurance company with one business model. Two giant pencils and a lot of red tape fling you into a busy town, and everything you break on the way goes on the claim form. Spend the payout on a better fall.

- **Everything breaks.** Every window, door, wall and sign. Every building has rooms to land in, no two of them alike, and nearly every building can come down.
- **Nobody is waiting for you.** People cook, argue, commute and sleep. Police chases, robberies, a runaway cheese and a piano on a tired rope all happen with or without you. Joining in pays.
- **It leaves a mark.** Injuries show, over whatever you are wearing, until you pay for a night in hospital.
- **All of it is made in code.** Every model, texture and sound is built while the game loads.

| | |
|---|---|
| ![Pulling back the sling](docs/aim.jpg) | ![The same town on a snowy night](docs/night.jpg) |
| ![The store, with four people to hire](docs/store.jpg) | ![The claim form after a good day](docs/claim.jpg) |

## Play

- **One fling**: get thrown once, retry as often as you like.
- **Five flings**: five goes at the same town. Nothing gets mended in between.
- **Bowling**: ten protesters stand in the plaza. Three flings to knock them over.
- **On foot**: in One fling, get off the sling and walk. Or walk it off after landing. Run, jump, barge through doors, throw yourself at things. The insurers pay a quarter.

Pick a time of day and the weather first. Rain and snow are slippery, fog hides the town, and a storm blows you about and strikes things with lightning. Both also decide who is out on the street.

Three dares are always open, twenty-five clauses pay once, eighteen secrets are hidden round the town, and ranks never run out. Your progress is saved in your browser and goes nowhere else.

## Controls

Pick up whatever you like. The hints on screen change to match, and menus work with all of them.

| | Mouse and keyboard | Controller | Touch |
|---|---|---|---|
| Aim, all the way round | Mouse or WASD | Either stick | Drag |
| Pull back, let go to fling | Hold left button or Space | Hold RT / R2 or A / Cross | Hold **Pull** |
| Think again | Right button or C | B / Circle | **Think again** |
| Steer in the air | WASD | Left stick | Left thumb |
| Look around in the air | Mouse | Right stick | Right thumb |
| Flop (costs nerve) | Space | A / Cross | **Flop** |
| Tantrum (goes bang) | F | RB / R1 | **Tantrum** |
| Grab and hang on | Shift or left button | RT / R2 | **Grab** |
| Strike a pose for style money | 1 2 3 4 | D-pad | **Pose** |
| Finish now | Enter | X / Square | **Finish** |
| Start again (Five flings and Bowling: end this fling) | R | Y / Triangle | From pause |
| Get off the sling, or back on | E | X / Square | **Get off**, **Sling** |
| On foot: walk | WASD | Left stick | Left thumb |
| On foot: run | Hold Shift | Hold RT / R2 | Push further |
| On foot: jump | Space | A / Cross | **Jump** |
| On foot: throw yourself | F | RB / R1 | **Dive** |
| Pause | Esc | Start / Options | Pause button |

Pause and pick Controls to see your keyboard, controller or phone drawn out; press a button and it lights up and says what it does. While paused, 1 to 5 dial the options.

Phones work either way up. On an iPhone, Share, then Add to Home Screen, gets rid of the address bar. Settings has look speed, upside-down look and controller rumble.

## People

Gary comes with the building. The other three are hired with his money, or with whoever's is handy. Each has a strength and a weakness, and their own wallet, gift shop, upgrades and injuries. Nothing is shared except rank, dares, clauses and secrets.

| | Fee | Good at | Bad at |
|---|---|---|---|
| Gary | | Paid 10% more | Flops 15% weaker |
| Nana | $30,000 | Falls 20% slower, steers 20% better | Injured 40% faster |
| Dusty | $90,000 | Launches 8% faster, one extra tantrum | Paid 15% less |
| Unit 4 | $200,000 | Walls 25% easier, injured 30% slower | Steers 30% worse, falls 10% faster |

Every payout goes to whoever was thrown. Their shop sells hair, hats, armour, footwear, flight gear, supplies for one fling and upgrades for good.

## Run it yourself

You need [Node.js](https://nodejs.org) 26 and [pnpm](https://pnpm.io) 11.

```bash
git clone https://github.com/UncleLYHME/act-of-clod.git
cd act-of-clod
pnpm install
pnpm dev        # http://localhost:5260
```

`pnpm build` puts the finished game in `dist/`. It is plain static files, so any web host will do. Or use the container:

```bash
docker build -t act-of-clod .
docker run --rm -p 8080:80 act-of-clod        # http://localhost:8080
```

If it runs slowly, pick **Fast** in Settings. Add `?fps` to the address to see frames a second.

## Work on it

```bash
pnpm check      # types
pnpm test       # scoring, shop, saves and rooms
pnpm e2e        # plays the real game in Chrome; needs `pnpm dev` running
```

[The code map](.docs/architecture.md) says where everything lives, which rules keep the town honest and how it stays fast on phones. Bug reports and pull requests are welcome.

## Built with

[TypeScript](https://www.typescriptlang.org), [Three.js](https://threejs.org) for drawing, [Rapier](https://rapier.rs) for physics and [Vite](https://vite.dev) for building.

The look was inspired by [High Rinse](https://github.com/vkhrystych/highrinse), and the idea of flinging a person at a town by PAIN on the PlayStation 3. This is a separate project with its own code and art, and is not connected to either.

## License

[MIT](LICENSE). The libraries and fonts it uses keep [their own licenses](public/licenses.txt).
