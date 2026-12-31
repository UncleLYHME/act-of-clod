import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { Machine } from './machine.ts'

const screen: Look = [.53, 0, .48, 0]
const black = 0x182035, white = 0xffeed4
const TURN = Math.PI * 2

function forecast(b: Batch) {
  b.box(1.385, .77, .012, 0, 0, 0, 0x266bb8, screen, 0)
    .box(.316, .695, .012, .502, 0, .011, 0x244276, screen, 0)
    .box(.842, .119, .014, -.177, -.276, .011, 0x16345c, screen, 0)
    .box(.22, .065, .017, -.453, -.276, .023, 0xec5d48, screen, 0)
  for (let i = 0; i < 3; i++) {
    const y = -.216 + i * .218
    b.cyl(.046, .046, .016, .436, y, .022, i ? 0xffcb40 : white, screen, 9, { rx: Math.PI / 2 })
    b.box(.119, .022, .009, .567, y, .021, white, screen, 0)
    b.box(.093, .018, .009, -.251 + i * .123, -.276, .023, white, screen, 0)
  }
  b.cyl(.136, .136, .015, -.32, .124, .019, 0xffc741, screen, 16, { rx: Math.PI / 2 })
  for (let i = 0; i < 9; i++) {
    const a = i * TURN / 9
    b.box(.042, .022, .013, -.32 + Math.cos(a) * .184, .124 + Math.sin(a) * .184, .021, 0xffde6c, screen, 0, { rz: a })
  }
}

function derby(b: Batch) {
  b.box(1.385, .77, .012, 0, 0, 0, 0x84c9ec, screen, 0)
    .box(1.38, .51, .018, 0, -.127, .013, 0x549465, screen, 0)
    .box(1.38, .33, .019, 0, -.123, .024, black, screen, 0)
  for (let i = -3; i <= 3; i++) {
    b.box(.084, .009, .014, i * .195, -.123, .039, white, screen, 0)
    const h = .105 + .034 * ((i + 4) % 3)
    b.box(.169, h, .018, i * .195, .039 + h / 2, .026, i % 2 ? 0x556f97 : 0xa46d70, screen, 0)
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 2; j++) b.box(.041, .041, .012, .403 + j * .041, -.267 + i * .041, .042,
      (i + j) % 2 ? white : 0x121222, screen, 0)
  }
}

function racer(b: Batch, c: number) {
  b.box(.166, .041, .018, 0, 0, 0, c, screen, .01)
    .box(.071, .034, .013, -.007, .032, 0, white, screen, .01)
  for (const e of [-1, 1]) b.cyl(.022, .022, .014, .05 * e, -.018, .013, black, screen, 8, { rx: Math.PI / 2 })
}

/** Two miniature broadcasts, built once for the whole neighbourhood.
 * A set out of view can advance both programmes without moving meshes. */
export function television(s: Site, thing: Thing) {
  const m = new Machine(s, thing, 'Living room TV', 'TV on', [0, .38, .153])
  m.eyeLevel = .796
  const weather = m.part('weather', forecast, 0, .79, .069)
  const cloud = m.part('cloud', b => {
    for (const e of [-1, 0, 1]) b.ball(e ? .064 : .094, .096 * e, e ? 0 : .038, 0, white, screen, { s: [1.13, .72, .08] })
  })
  const track = m.part('track', derby, 0, .79, .07)
  const red = m.part('red car', b => racer(b, 0xf05447))
  const gold = m.part('gold car', b => racer(b, 0xffc038))
  m.power(weather, cloud, track, red, gold)
  const press = () => {
    const forecast = m.verb === 'TV on', race = m.verb === 'Channel'
    m.play('dial', .42)
    weather.show(forecast)
    cloud.show(forecast)
    track.show(race)
    red.show(race)
    gold.show(race)
    if (forecast) m.run(t => {
      if (t === 0 || s.eye.distanceToSquared(m.at) < 50 ** 2) cloud.pose(-.19 + .233 * Math.sin(t), .833, .114)
    }, 'Channel')
    else if (race) m.run(t => {
      if (t === 0 || s.eye.distanceToSquared(m.at) < 50 ** 2) {
        red.pose((t * .61 % 1.15) - .575, .579, .132)
        gold.pose(((t * .52 + .41) % 1.15) - .575, .726, .132)
      }
    }, 'TV off')
    else m.stop('TV on')
  }
  m.use = press
  return { receiver: m, press }
}

export function stereo(s: Site, thing: Thing) {
  const m = new Machine(s, thing, 'Listening station', 'Play', [.25, .9, .471])
  m.eyeLevel = 1.076
  const disc = m.part('record', b => {
    b.cyl(.306, .306, .007, 0, 0, 0, 0x1a1b27, LOOK.gloss, 32)
      .cyl(.105, .105, .009, 0, 0, 0, 0xe3653d, LOOK.enamel, 22)
      .cyl(.009, .009, .033, 0, 0, 0, 0xc5ae88, LOOK.metal, 7)
    for (let i = 0; i < 5; i++) b.ring(.13 + i * .038, .0021, 0, .003, 0, 0x454350, LOOK.gloss, { rx: Math.PI / 2 }, 30)
    b.box(.093, .002, .031, .008, .006, -.054, white, LOOK.matte, 0)
  }, 0, 1.105, .05)
  const led = m.part('amp', b => {
    for (const e of [-1, 1]) {
      for (let j = 0; j < 4; j++) b.box(.032, .015, .012, .042 * j, .015 * e, .004, j === 3 ? 0xffb133 : 0x67ffa2, LOOK.lamp, 0)
    }
  }, .519, .896, .476)
  m.power(led)
  m.resetWith(() => disc.pose(0, 1.105, .05).show())
  m.use = () => {
    m.play('clink', .33)
    if (m.verb === 'Stop') {
      led.show(false)
      m.stop('Play')
      return
    }
    // Use the town's own short disco cue. The needle reaches the end
    // even if the listener has wandered out of earshot.
    let next = 0
    m.run(t => {
      if (t > 9) {
        led.show(false)
        m.stop('Play')
      } else if (t === 0 || s.eye.distanceToSquared(m.at) < 36 ** 2) {
        disc.pose(0, 1.105, .05, -t * TURN * 33.3 / 60)
        led.show(Math.sin(t * 12.566) > -.7)
        if (t >= next && t < 8.4) {
          next = (Math.floor(t / 1.5) + 1) * 1.5
          m.play('disco', .46)
        }
      }
    }, 'Stop')
  }
}
