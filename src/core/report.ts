/** Say how far along a job is, 0 to 1, and what comes next. Wait for it: that is when the screen gets to redraw. */
export type Report = (done: number, doing: string) => Promise<void>
