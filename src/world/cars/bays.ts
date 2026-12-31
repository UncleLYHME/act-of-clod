import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { distance } from './views.ts'

const INK = 0x272835, BLACK = 0x161b27, STEEL = 0x8d9ba8, GOLD = 0xffba2e, CREAM = 0xffecca

/** Transverse four with a ribbed cam cover, four runners, an airbox,
 * battery and a yellow dipstick. Leave the painted lips clear of the seal. */
export function engine(b: Batch, truck: boolean, kit?: string): void {
  const race = kit === 'race', colour = race ? GOLD : kit ? 0x1bafc0 : 0xc83b2d
  if (truck) {
    // The cab sits over the motor. The grille swings up for radiator
    // access and exposes the cooling fan and hoses behind it.
    b.box(.829, .365, .052, 0, .27, 2.006, BLACK, LOOK.rubber, .014)
    if (distance(b)) return
    for (let i = -10; i <= 10; i++) b.box(.014, .277, .017, i * .032, .264, 2.032, STEEL, LOOK.metal, .003)
    b.ring(.139, .012, .092, .27, 2.042, kit ? colour : INK, LOOK.rubber, {}, 18)
    const blades = race ? 6 : kit ? 4 : 3
    for (let i = 0; i < blades; i++) b.box(.044, .243, .015, .092, .27, 2.045, kit ? colour : 0x454a55, LOOK.matte, .006, { rz: i * Math.PI / blades })
    b.cyl(.04, .04, .024, .092, .27, 2.051, GOLD, LOOK.paint, 12, { rx: Math.PI / 2 })
    b.pipe([[-.37, .34, 2.035], [-.28, .34, 2.045], [-.26, .19, 2.045], [-.17, .166, 2.04]], .021, INK, LOOK.rubber, 8)
    return
  }
  b.box(1.171, .042, .673, 0, .013, 1.341, BLACK, LOOK.rubber, .013)
  for (const s of [-1, 1]) {
    b.box(.087, .156, .643, .558 * s, .108, 1.338, INK, LOOK.rubber, .021)
    b.box(1.108, .117, .064, 0, .094, 1.34 + .304 * s, INK, LOOK.rubber, .016)
  }
  b.box(.502, .107, .334, .027, .097, 1.307, STEEL, LOOK.metal, .027)
  b.box(.508, .079, .173, .027, .18, 1.246, colour, LOOK.enamel, .031)
  if (distance(b)) return
  b.box(.315, .011, .069, .004, .221, 1.246, INK, LOOK.rubber, .005)
  for (let i = -2; i <= 2; i++) b.box(.019, .008, .053, i * .049, .229, 1.246, CREAM, LOOK.metal, .004, { ry: .24 })
  b.cyl(.039, .043, .018, .214, .219, 1.24, GOLD, LOOK.paint, 12)
  for (let i = 0; i < 4; i++) {
    const x = -.132 + .106 * i
    b.pipe([[x, .167, 1.285], [x, .182, 1.394], [x + .02, .154, 1.454], [x + .049, .09, 1.493]], race ? .035 : .029, race ? 0xcc8744 : 0xcbd4da, LOOK.metal, 10)
    b.cyl(.015, .015, .025, x, .16, 1.129, INK, LOOK.rubber, 8)
  }
  b.box(.191, .126, .272, -.393, .134, 1.267, 0x2d3c58, LOOK.matte, .014)
  b.box(.199, .03, .28, -.393, .201, 1.267, INK, LOOK.rubber, .012)
  for (const s of [-1, 1]) b.box(.055, .026, .048, -.428, .222, 1.267 + .091 * s, s < 0 ? 0xec4730 : STEEL, LOOK.paint, .009)
  b.box(.189, .129, .225, .403, .122, 1.331, INK, LOOK.rubber, .023)
  for (let i = -3; i <= 3; i++) b.box(.134, .012, .015, .403, .189, 1.331 + i * .026, kit ? colour : 0x586070, LOOK.metal, .005)
  b.pipe([[.402, .135, 1.275], [.402, .166, 1.123], [.261, .16, 1.123], [.207, .169, 1.186]], race ? .044 : .036, kit ? colour : 0x41434a, LOOK.rubber, 10)
  b.pipe([[-.179, .119, 1.39], [-.305, .127, 1.46], [-.314, .125, 1.553], [-.389, .115, 1.62]], .022, INK, LOOK.rubber, 9)
  b.box(.98, .079, .061, 0, .12, 1.59, STEEL, LOOK.metal, .009)
  b.cyl(.054, .061, .081, .431, .119, 1.516, 0xe6d9bd, LOOK.matte, 12)
  b.cyl(.038, .038, .023, .431, .17, 1.516, 0x437bb5, LOOK.paint, 10)
  b.ring(.027, .009, -.209, .18, 1.441, GOLD, LOOK.paint, {}, 12)
  b.cyl(.008, .008, .079, -.209, .119, 1.441, GOLD, LOOK.paint, 8)
}

/** A lined luggage well behind the seats and a strapped-in emergency kit. */
export function luggage(b: Batch): void {
  b.box(.91, .031, .563, 0, .108, -1.386, INK, LOOK.rubber, .008)
  b.box(.869, .197, .048, 0, .023, -1.602, INK, LOOK.rubber, .017)
  for (const s of [-1, 1]) b.box(.1, .196, .577, .45 * s, .195, -1.39, INK, LOOK.rubber, .019)
  if (distance(b)) return
  for (let i = -5; i <= 5; i++) b.box(.019, .012, .383, .072 * i, .125, -1.385, 0x434253, LOOK.rubber, .005)
  b.box(.386, .18, .204, .137, .218, -1.276, 0xe95032, LOOK.paint, .024)
  b.box(.104, .027, .012, .137, .218, -1.382, CREAM, LOOK.paint, .004)
  b.box(.027, .103, .012, .137, .218, -1.382, CREAM, LOOK.paint, .004)
  for (const s of [-1, 1]) b.box(.027, .189, .219, .137 + s * .134, .219, -1.277, BLACK, LOOK.rubber, .009)
}

export function loadBay(b: Batch, paint: number): void {
  b.box(1.914, .141, 2.708, 0, 1.322, -.55, paint, LOOK.enamel, .067)
  b.box(1.893, .884, .101, 0, .863, .725, paint, LOOK.matte, .048)
  for (const s of [-1, 1]) {
    b.box(.151, .93, 2.687, s * .897, .89, -.55, paint, LOOK.enamel, .069)
    b.box(.045, .802, 2.534, s * .81, .836, -.547, 0x665964, LOOK.matte, .018)
  }
  if (distance(b)) return
  b.box(1.584, .057, 2.512, 0, .629, -.566, 0x564d52, LOOK.rubber, .008)
  for (let i = -3; i <= 3; i++) b.box(.034, .015, 2.213, i * .213, .663, -.58, STEEL, LOOK.metal, .006)
  for (const [x, z] of [[-.416, -.25], [.33, -.567], [-.431, -1.242]] as const) {
    b.box(.492, .405, .54, x, .873, z, 0xbd834a, LOOK.matte, .021)
    b.box(.086, .411, .544, x, .874, z, 0xe0b571, LOOK.paint, .009)
    b.box(.114, .092, .013, x + .115, .924, z - .273, CREAM, LOOK.matte, .004)
  }
}
