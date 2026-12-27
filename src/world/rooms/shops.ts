import type { StyleKey } from './decor.ts'
import type { ItemKey } from './items.ts'

interface Bay { title: string; put: readonly [ItemKey, ...ItemKey[]] }
export interface ShopPlan { style: StyleKey; value: number; bays: readonly Bay[] }
const bay = (title: string, ...put: [ItemKey, ...ItemKey[]]): Bay => ({ title, put })

/** The ground floor of every shop, bay by bay from its left. */
export const SHOPS: Readonly<Record<string, ShopPlan>> = {
  'Slice of Life': { style: 'tiled', value: 380, bays: [bay('Oven end', 'pizzaoven'), bay('Till, sticky', 'counter'), bay('Table four', 'dining', 'cactus'), bay('Deliveries, cold', 'pizzas')] },
  'Crumbs': { style: 'cosy', value: 380, bays: [bay('Loaves', 'breadrack'), bay('Counter, floury', 'counter'), bay('Dough department', 'mixer'), bay('Bagel tower', 'bagels', 'cake')] },
  'Plot Holes Books': { style: 'grand', value: 400, bays: [bay('Mystery, unsolved', 'bookcase', 'skeleton'), bay('Till, page 94', 'counter'), bay('Romance, dog-eared', 'bookpile', 'armchair'), bay('Self-help, help yourself', 'bookcase', 'globe')] },
  'Suits You': { style: 'grand', value: 420, bays: [bay('Pinstripes', 'suitrail'), bay('Counter, sir', 'counter'), bay('Fitting, does not', 'fitting'), bay('Window staff', 'mannequins')] },
  'Plaice Holder': { style: 'beach', value: 420, bays: [bay('Catch of last week', 'fishcounter'), bay('Till, scaly', 'counter'), bay('Lobster, not for sale', 'lobster'), bay('Live bait', 'tank', 'dinghy')] },
  'Root Cause': { style: 'jungle', value: 380, bays: [bay('Cut flowers', 'flowers'), bay('Till, overgrown', 'counter'), bay('Do not feed', 'flytrap'), bay('Prickly section', 'cactus', 'monstera')] },
  'Bean Counter': { style: 'office', value: 400, bays: [bay('Beans, audited', 'sacks'), bay('Espresso, itemised', 'coffee'), bay('Till, balanced', 'counter'), bay('Window seat, laptop', 'dining'), bay('Roastery, singed', 'still', 'sacks')] },
  'Second Hand Shoes': { style: 'cosy', value: 380, bays: [bay('Left feet', 'shoes'), bay('Right feet, on order', 'shoes', 'boxes'), bay('Till, laced', 'counter'), bay('Size 94', 'boot'), bay('Try them on', 'armchair', 'fitting'), bay('Smell, clearance', 'laundry')] },
  'Fork It': { style: 'romance', value: 400, bays: [bay('Table one, waiting', 'dining'), bay('Table two, arguing', 'dining', 'cake'), bay('Till, tip expected', 'counter'), bay('Kitchen, swearing', 'oven', 'fridge'), bay('Pudding', 'jelly'), bay('Table six, proposing', 'feast')] },
  'Rear End Repairs': { style: 'works', value: 420, bays: [bay('Engine, whose', 'engine'), bay('Till, oily', 'counter'), bay('Tyres, tired', 'tyres'), bay('Waiting area, since May', 'armchair', 'skeleton')] },
  'Second Thoughts': { style: 'farm', value: 420, bays: [bay('Regrets, assorted', 'gramophone', 'horse'), bay('Till, hesitant', 'counter'), bay('Wedding dress, unused', 'suitrail', 'mannequins'), bay('Exercise kit, mint', 'treadmill')] },
  'The Dog and Claim': { style: 'grand', value: 460, bays: [bay('Public bar', 'bar', 'barrels'), bay('Pool, for a pint', 'pool'), bay('Old Bert\'s corner', 'armchair', 'barrels'), bay('Karaoke, sorry', 'speaker', 'drums')] },
  'Knock Off Shop': { style: 'neon', value: 440, bays: [bay('Handbags, "Goochy"', 'fakes'), bay('Till, cash only', 'counter'), bay('Masterpieces, wet', 'easel', 'banana'), bay('Tellies, no box', 'telly', 'boxes')] },
  'Glazed & Confused': { style: 'romance', value: 460, bays: [bay('Doughnuts, stacked', 'doughnuts'), bay('Sprinkle silo', 'sprinkles'), bay('Till, sugary', 'counter'), bay('Jam injection', 'mixer'), bay('Taste testing', 'dining', 'doughnuts'), bay('Fryer, bubbling', 'cauldron', 'pizzas')] },
}
