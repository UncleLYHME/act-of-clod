export interface Secret {
  id: string
  title: string
  /** Shown before it is found. Vague on purpose. */
  hint: string
  /** Shown when it is. */
  note: string
}

export const SECRETS: readonly Secret[] = [
  { id: 'disco', title: 'Tuesday Night Fever', hint: 'Somebody above the bakery has purple lights on', note: 'Nobody heard you come in.' },
  { id: 'cats', title: 'One Cat Too Many', hint: 'It smells of tuna on the hotel\'s third floor', note: 'There were eight. Now they are everywhere.' },
  { id: 'shark', title: 'No Pets Clause', hint: 'The fish shop has a very fresh delivery upstairs', note: 'It is only small. So far.' },
  { id: 'press', title: 'Quantitative Easing', hint: 'A back room high above the pizza place hums at night', note: 'The money is as real as you want it to be.' },
  { id: 'tnt', title: 'Amateur Pyrotechnics Society', hint: 'The hotel has a hobby room. Fifth floor', note: 'Membership has just gone down.' },
  { id: 'ducks', title: 'Church of the Great Quack', hint: 'Golden light in Flatpack Court', note: 'You are the prophecy.' },
  { id: 'saucer', title: 'Committee for Outer Space', hint: 'Turn round. That green light behind you is not a lamp', note: 'They took you up for a chat.' },
  { id: 'model', title: 'The Other Claimant', hint: 'Someone on the top floor behind you is planning something small', note: 'It has a tiny you in it.' },
  { id: 'goose', title: 'Goose Airbnb', hint: 'One star. Host was hostile. Flatpack Court', note: 'It has read your policy.' },
  { id: 'phone', title: 'Wrong Number', hint: 'Answer a public telephone with your whole body', note: 'Your call has been transferred.' },
  { id: 'loo', title: 'One Small Step', hint: 'Knock before entering the portable toilet', note: 'It was occupied by ambition.' },
  { id: 'gasmain', title: 'Mind the Gap', hint: 'Do not touch the gas valve on Excess Avenue', note: 'All the way down the road. Lovely.' },
  { id: 'fuse', title: 'Red Cable', hint: 'Follow a red cable to see where it goes', note: 'So that is what it does.' },
  { id: 'sky', title: 'The Sky Is Painted On', hint: 'Go as far as you can, then a bit further', note: 'They told you it went on for ever.' },
  { id: 'sun', title: 'Lights Out', hint: 'Icarus had the right idea but no rocket', note: 'Four hundred kilowatts. You were warned by nobody.' },
  { id: 'cloud', title: 'Head In It', hint: 'Look up. Those strings are holding something', note: 'Every cloud has a wire.' },
  { id: 'tunnel', title: 'Light At The End', hint: 'Follow the traffic out of town, if you can', note: 'The cars know a trick.' },
  { id: 'gnomes', title: 'Gnome Man\'s Land', hint: 'Find all ten missing gnomes', note: 'They did not want to be found.' },
]
export const GNOMES = 10
export const SECRET_BONUS = 2500

export const isGnome = (id: string): boolean => /^gnome\d$/.test(id)
export const gnomesFound = (found: readonly string[]): number => found.filter(isGnome).length

/** What finding `id` adds to the list, given what was found before. */
export function discover(found: readonly string[], id: string): string[] {
  if (found.includes(id)) return []
  const add = [id]
  if (isGnome(id) && gnomesFound([...found, id]) === GNOMES) add.push('gnomes')
  return add
}
