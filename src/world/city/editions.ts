import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

export interface Edition {
  title: string
  by: string
  color: number
  pages: readonly string[]
}

/** The same titles turn up in homes, the public stacks and used bookshops. */
export const editions: readonly Edition[] = [
  { title: 'The Borrowed Bell', by: 'Bea Chimes', color: 0xd74132, pages: [
    'At nine on Tuesday, the bell tower went missing. The bell was still up there, ringing on time.',
    'We asked the librarian. She checked the card and shut the drawer.',
    '“Due back Thursday,” she said. “You can put a hold on it.”',
  ] },
  { title: 'Learning to Land', by: 'G. Clod', color: 0x1e918e, pages: [
    'On the way down, press Jump again to turn a somersault. Give yourself room for the second half.',
    'For a backflip, pull back as you start the turn. Pick out a soft landing before you leave the roof.',
    'A sofa is a fine choice. Check first for a cat.',
  ] },
  { title: 'Fowl Weather', by: 'M. Drake', color: 0xf0ac2f, pages: [
    'The duck forecast is cloudy across the river with a good chance of crusts.',
    'On the west bank, high winds have lifted a whole flock of umbrellas.',
    'Tomorrow, look for bright yellow boots and the first puddles of spring.',
  ] },
  { title: 'A Short History of Lifts', by: 'Otis Upp', color: 0x4261bb, pages: [
    'The first lift in Lower Premium went up once. It was built to deliver a piano.',
    'For thirty years the building had music on the seventh floor and a deep hole in the lobby.',
    'The new owners have ordered another piano. They plan to use a rope.',
  ] },
  { title: 'The Lost Tram', by: 'Linus Loopp', color: 0x993f6e, pages: [
    'I took the tram round the block to lose a man in a green hat.',
    'At every stop, there he was again, standing perfectly still beside a dog.',
    'On the fourth lap I got off and read the plaque at his feet.',
  ] },
  { title: 'Gardens of the East Bank', by: 'Rose Espalier', color: 0x328754, pages: [
    'Where the streets run diagonally, follow them inwards. Four long views meet at the rose garden.',
    'Walk the circle slowly. From one side you can frame the high roofs of Grand between the petals.',
    'A good garden makes you forget which road you came in on.',
  ] },
  { title: 'A Lorry of Lemons', by: 'Pip Zest', color: 0xdf6339, pages: [
    'A crate tipped off the back of a lorry at the docks. By noon there were lemons in every gutter.',
    'The grocer offered a penny a lemon. The children offered a glass of lemonade for two.',
    'By tea time the grocer had bought back his entire shipment, one glass at a time.',
  ] },
  { title: 'Small Print', by: 'The Claims Office', color: 0x513d91, pages: [
    'Damage sustained while reading this book is covered under the usual terms.',
    'Damage caused by throwing this book is a separate matter.',
    'Please return the evidence to the shelf where you found it.',
  ] },
]

/** Gold-foil cartouche, cloth binding and visible cream page edges. */
export function hardback(b: Batch, color: number, open = false) {
  if (!open) {
    b.box(.244, .335, .067, 0, 0, 0, color, LOOK.matte, .006)
      .box(.234, .316, .052, .009, 0, 0, 0xffefc1, LOOK.matte, 0)
      .box(.026, .337, .074, -.11, 0, 0, 0x512c25, LOOK.wood, 0)
      .box(.164, .075, .006, .008, .084, .035, 0xffdf85, LOOK.metal, 0)
    for (const y of [.099, .073]) b.box(.112, .012, .006, .008, y, .039, color, LOOK.matte, 0)
    b.box(.067, .067, .009, .008, -.058, .035, 0xffdf85, LOOK.metal, 0, { rz: .785 })
    for (const y of [-.135, .135]) b.box(.029, .016, .079, -.11, y, 0, 0xedc263, LOOK.metal, 0)
    return
  }
  for (const side of [-1, 1]) b.at(0, 0, 0, .31 * side, () => {
    b.box(.238, .32, .016, .118 * side, 0, .01, color, LOOK.matte, 0)
      .box(.224, .307, .033, .113 * side, 0, -.009, 0xffebbe, LOOK.matte, 0)
    for (let i = 0; i < 7; i++) b.box(i % 3 === 0 ? .108 : .157, .007, .004, .114 * side, .098 - .032 * i, -.026, 0x87725b, LOOK.matte, 0)
  })
  b.box(.024, .108, .009, .016, -.146, -.034, 0xd5372e, LOOK.matte, 0)
}
