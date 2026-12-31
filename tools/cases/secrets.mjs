// Every secret has to be findable by somebody with a sling and four keys.
import { SECRET_ROOMS } from '../../src/world/secret-rooms.ts'

const has = (id) => `() => clod.game.save.secrets.includes('${id}')`
const room = ([key, { secret }]) => {
  const [building, c, r, f] = key.split('|')
  return {
    name: `secret-${secret}`,
    js: `(() => {
      const b = clod.game.town.buildings.find((x) => x.spec.name === '${building}'), at = b.shell.rooms.get(b.structure.index({ c: ${c}, r: ${r}, f: ${f} })).at.toArray()
      at[1] += 1
      const pane = b.shell.panes.find((x) => x.cell === b.structure.index({ c: ${c}, r: 0, f: ${f} })).thing.home.p.toArray()
      try { return bot.hunt(pane, ${has(secret)}, { offsets: [[0, 0], [0, 0.8], [1, 0]], pulls: [1, 0.75, 0.5, 0.3] }) } catch { /* from another angle, then */ }
      try { return bot.hunt(at, ${has(secret)}, { pulls: [1, 0.96, 0.85, 0.6, 0.3, 0.1] }) } catch (e) { throw new Error(at.map((v) => v.toFixed(0)) + ' ' + e.message) }
    })()`,
  }
}
const thing = (id, name, o = {}) => ({
  name: `secret-${id}`,
  js: `(() => {
    const spots = clod.game.physics.things.filter((t) => t.name === '${name}').map((t) => t.home.p.toArray())
    let last
    for (const p of spots) try { return bot.hunt(p, ${has(id)}, ${JSON.stringify(o)}) } catch (e) { last = e }
    throw last
  })()`,
})

const shot = (id, aims, first = '') => ({
  name: `secret-${id}`,
  js: `(() => { ${first} for (const a of ${JSON.stringify(aims)}) { bot.fling(a); for (let i = 0; i < 420 && clod.game.state.kind === 'flight'; i++) { clod.step(1, 1 / 60, false); if ((${has(id)})()) return { ...a, seconds: +(i / 60).toFixed(1) } } if (clod.game.state.kind === 'flight') clod.game.retry(); clod.game.toMenu() } throw new Error('never saw it') })()`,
})

export default [
  // The same shots to the east now land in the city or the river.
  shot('sky', [{ yaw: -2.6, pitch: 0.6 }, { yaw: -1.7, pitch: 0.7 }]),
  // the lamp is too high for a beginner: this takes a career and a rocket
  shot('sun', [-1.43, -1.35, -1.5, -1.28, -1.58].flatMap((yaw) => [0.86, 0.8].map((pitch) => ({ yaw, pitch }))), "clod.save.lifetime = 6e5; bot.seat('dusty', { back: 'rocket' });"),
  thing('cloud', 'Cloud, on a string'),
  { name: 'secret-tunnel', js: `(() => { for (const x of [121.67, -121.67]) try { return bot.hunt([x, 3, -8], ${has('tunnel')}) } catch (e) { var last = e } throw last })()` },
  ...Object.entries(SECRET_ROOMS).map(room),
  thing('phone', 'Telephone box'),
  thing('loo', 'Portable toilet', { pulls: [1, 0.96, 0.75, 0.92, 0.5, 0.6, 0.3] }),
  {
    name: 'secret-gasmain',
    js: `(() => { const t = clod.game.physics.things.find((x) => x.name.startsWith('Gas valve')); return bot.hunt(t.home.p.toArray(), ${has('gasmain')}, { pulls: [0.2, 0.05, 0.35, 0.5, 0.7, 1, 0.28, 0.12, 0.42] }) })()`,
  },
  {
    name: 'secret-fuse',
    // The two high street crates are under awnings. Aim for the
    // tower cable beside the fountain for a clear shot from the roof.
    js: `(() => bot.hunt([6.4, 0.8, -50.4], ${has('fuse')}, { pulls: [0.9, 0.88, 0.92, 1] }))()`,
  },
  ...Array.from({ length: 10 }, (_, i) => ({
    name: `secret-gnome${i}`,
    js: `(() => { const p = clod.game.physics.things.filter((t) => t.name === 'Missing gnome')[${i}].home.p.toArray(); return { home: p.map((v) => +v.toFixed(1)), ...bot.hunt(p, ${has(`gnome${i}`)}, { pulls: [1, 0.96, 0.92, 0.8, 0.6, 0.45, 0.25] }) } })()`,
  })),
]
