/** One-colour shop signs, cut from a 100 by 76 stencil. The openings
 * take the colour of the painted ground behind the gilt. */
const marks = {
  fish: 'M3 15L26 29Q61 -5 98 38Q61 81 26 47L3 61L8 38ZM74 29a5 5 0 1 0 10 0a5 5 0 1 0-10 0M67 19Q50 38 67 57Q60 38 67 19M36 28Q53 34 52 45L33 37Z',
  bread: 'M4 49Q3 27 23 18Q48 5 77 17Q100 26 96 47Q93 63 80 63H21Q8 63 4 49M25 24Q40 26 39 48ZM43 19Q60 22 59 46ZM62 20Q79 23 78 47Z',
  books: 'M47 17Q28 4 10 9V55Q28 50 47 64ZM53 17Q72 4 90 9V55Q72 50 53 64ZM3 17H6V60Q20 57 37 64L45 70Q21 63 3 67ZM97 17H94V60Q80 57 63 64L55 70Q79 63 97 67Z',
  suits: 'M5 8Q17 6 39 24V52Q18 69 5 68Q-1 38 5 8M12 30L34 38L12 44L26 38ZM95 8Q83 6 61 24V52Q82 69 95 68Q101 38 95 8M88 30L66 38L88 44L74 38ZM43 25H57V51H43Z',
  pizza: 'M7 18Q50 -9 93 18L88 26Q50 4 12 26ZM14 30Q50 10 86 30L50 73ZM31 33a6 6 0 1 0 12 0a6 6 0 1 0-12 0M56 31a7 7 0 1 0 14 0a7 7 0 1 0-14 0M43 50a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
  plants: 'M51 55Q44 9 93 3Q95 42 61 48L78 18Q55 42 54 72H47Q47 51 21 35L42 57Q12 61 6 19Q37 16 51 55Z',
  coffee: 'M10 26H74V30Q99 24 94 43Q91 57 65 56L58 62H28Q12 56 10 26M74 36L70 49Q86 49 87 40Q88 34 74 36M3 65H89L76 72H17ZM31 23Q13 14 34 1Q25 13 37 16ZM49 23Q34 14 53 1Q45 13 55 16Z',
  shoes: 'M9 29L15 8H44L48 18L36 24L39 29L53 23L60 29L48 36L51 41L65 34L74 40Q94 40 95 54Q92 59 67 59H6ZM6 63H96L92 70H43L31 65V70H7Z',
  dinner: 'M9 54Q14 21 46 17L45 12Q36 4 50 4Q64 4 55 12L54 17Q86 21 91 54ZM20 47Q25 28 45 25Q32 30 28 47ZM1 58H99L90 68H10Z',
  antiques: 'M47 15V11H39V3H61V11H53V15A30 30 0 1 1 47 15M50 21a24 24 0 1 0 .01 0M47 25H53V43L66 51L63 56L47 46Z',
  tyres: 'M50 3a35 35 0 1 0 .01 0M50 16a22 22 0 1 0 .01 0M50 20a18 18 0 1 0 .01 0M50 25a5 5 0 1 0 .01 0M38 41a5 5 0 1 0 .01 0M62 41a5 5 0 1 0 .01 0',
  pub: 'M12 19Q7 3 25 9Q34 -2 46 8Q59 2 62 12Q76 10 69 24H12ZM14 28H69V32Q92 25 90 42Q88 58 69 59V72H14ZM69 38V52Q81 51 82 42Q82 36 69 38M24 33H30V65H24ZM39 33H45V65H39ZM54 33H60V65H54Z',
  bags: 'M8 68L15 22H32Q31 2 50 2Q69 2 68 22H85L92 68ZM39 22H61Q61 9 50 9Q39 9 39 22M19 60L23 31H28L27 60ZM34 33H66V39H34Z',
  doughnuts: 'M50 3a40 35 0 1 0 .01 0M50 24a16 14 0 1 0 .01 0M25 19L34 23L31 28L22 24ZM51 9L57 11L54 19L48 17ZM76 25L81 28L75 36L70 33ZM30 51L34 55L26 60L23 56ZM64 54L72 57L70 63L62 59Z',
}
export type Trade = keyof typeof marks

/** The two flanking motifs face the name. Lettering flips during play,
 * so measure each new line before painting the pinstripes. */
export function gild(g: CanvasRenderingContext2D, trade: Trade, w: number, h: number, line: number): void {
  const glyph = new Path2D(marks[trade]), unit = h / 100
  for (const side of [-1, 1]) {
    g.save()
    g.translate(w / 2, h / 2)
    g.scale(side * unit, unit)
    const offset = line / (2 * unit) + 81, end = w / (2 * unit) - 39
    const size = Math.min(1, (end - offset + 28) / 74)
    if (end > offset + 89) {
      const long = end - offset - 89
      g.globalAlpha = .72
      g.fillRect(offset + 66, -2, long, 4)
      g.beginPath()
      g.moveTo(end - 15, 0)
      g.lineTo(end, -10)
      g.lineTo(end + 15, 0)
      g.lineTo(end, 10)
      g.fill()
      g.globalAlpha = 1
    }
    if (size > .52) {
      g.translate(offset + 50 * size, -38 * size)
      g.scale(-size, size)
      g.fill(glyph, 'evenodd')
    }
    g.restore()
  }
}
