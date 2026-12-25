/** Milliseconds of work before whoever is at the menu gets a word in. A tap is three words: down, up and click. */
const TURN = 25
let turn = TURN, last = 0

/** They have pressed Start. There is nothing left to press, and every pause is another picture of the loading screen: a second in all on a slow phone. */
export function hurry(): void {
  turn = TURN * 8
}

/** Let the page answer, if it has been a while. Not with a timer: a tab in the background would be kept waiting for those. */
export async function breathe(): Promise<void> {
  if (performance.now() - last < turn) return
  await new Promise<void>((next) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      next()
    }
    port2.postMessage(null)
  })
  last = performance.now()
}

/** Do a long job a piece at a time. It says `yield` wherever it can be left for a moment. */
export async function gradually<T>(job: Generator<void, T>): Promise<T> {
  for (;;) {
    const { done, value } = job.next()
    if (done) return value
    await breathe()
  }
}
/** The same job in one go, once there is a game to hold up. */
export function atOnce(job: Generator<void>): void {
  while (!job.next().done);
}
