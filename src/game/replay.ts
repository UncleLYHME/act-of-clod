import type { Quality } from '../gfx/tier.ts'
import type { Fling } from './fling.ts'

interface Frame { image: WebGLFramebuffer; pixels: WebGLRenderbuffer; w: number; h: number }
const BACK = new Float32Array([0.055, 0.067, 0.135, 1])

/** A short rolling lead-in plus the aftermath of the hardest knock. The picture
 * stays on the graphics card, including during playback. No readback or re-simulation. */
export class Replay {
  private readonly recent: Frame[] = []
  private readonly clip: Frame[] = []
  private readonly spare: Frame[] = []
  private gl: WebGL2RenderingContext | null = null
  private hardest = 0
  private remaining = 0
  private wait = 0
  private failed = false
  private width = 0
  private height = 0
  fps = 18
  screen: HTMLElement | null = null
  index = 0

  get frames(): readonly Frame[] {
    return this.clip.length >= 3 ? this.clip : this.recent
  }

  private release(frame: Frame): void {
    this.gl?.deleteFramebuffer(frame.image)
    this.gl?.deleteRenderbuffer(frame.pixels)
  }

  reset(): void {
    for (const frame of new Set([...this.recent, ...this.clip, ...this.spare])) this.release(frame)
    this.recent.length = this.clip.length = this.spare.length = 0
    this.gl = this.screen = null
    this.hardest = this.remaining = this.wait = this.index = 0
    this.failed = false
  }

  /** Keep only the evidence that made it onto the claim. */
  finish(): void {
    const keep = this.frames
    for (const frame of this.spare) this.release(frame)
    this.spare.length = 0
    const discard = keep === this.clip ? this.recent : this.clip
    for (const frame of discard) if (!keep.includes(frame)) this.release(frame)
    discard.length = 0
  }

  private make(gl: WebGL2RenderingContext): Frame | null {
    const image = gl.createFramebuffer(), pixels = gl.createRenderbuffer()
    if (image && pixels) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, pixels)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, this.width, this.height)
      gl.bindRenderbuffer(gl.RENDERBUFFER, null)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, image)
      gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, pixels)
      const ok = gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
      if (ok) return { image, pixels, w: this.width, h: this.height }
    }
    gl.deleteFramebuffer(image)
    gl.deleteRenderbuffer(pixels)
    // A phone which cannot keep a clip can always play the game.
    this.reset()
    this.failed = true
    return null
  }

  /** Called immediately after the final pass, with the default framebuffer bound.
   * The most we hold is two lead-ins and one aftermath, even on a long chain. */
  capture(gl: WebGL2RenderingContext, f: Fling, dt: number, quality: Quality): void {
    if (this.failed || f.strolling || f.time < 0.12 || (this.wait -= dt) > 0) return
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
    if (!w || !h) return
    if (!this.gl) {
      this.gl = gl
      const small = quality === 'low' || matchMedia('(pointer: coarse)').matches
      this.fps = small ? 15 : 18
      const edge = small ? 560 : quality === 'high' ? 960 : 800
      const factor = Math.min(1, edge / Math.max(w, h), Math.sqrt(edge ** 2 * 9 / 16 / (w * h)))
      this.width = Math.max(1, Math.round(w * factor))
      this.height = Math.max(1, Math.round(h * factor))
    }
    const period = 1 / this.fps
    this.wait = period + Math.max(-period / 2, this.wait)
    if (f.claim.hardest > this.hardest) {
      this.hardest = f.claim.hardest
      for (const old of this.clip) if (!this.recent.includes(old)) this.spare.push(old)
      this.clip.length = 0
      this.clip.push(...this.recent)
      this.remaining = Math.ceil(1.5 * this.fps)
    }
    const old = this.recent.length >= Math.ceil(1.2 * this.fps) ? this.recent.shift() : undefined
    const frame = old && !this.clip.includes(old) ? old : this.spare.pop() ?? this.make(gl)
    if (!frame) return
    // Keep the aspect of each frame through a resize or a phone rotation.
    const scale = Math.min(this.width / w, this.height / h)
    frame.w = Math.max(1, Math.round(w * scale))
    frame.h = Math.max(1, Math.round(h * scale))
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame.image)
    gl.blitFramebuffer(0, 0, w, h, 0, 0, frame.w, frame.h, gl.COLOR_BUFFER_BIT, gl.LINEAR)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
    this.recent.push(frame)
    if (this.remaining > 0) { this.clip.push(frame); this.remaining-- }
  }

  /** The film window is part of the normal page. Fit the recorded picture into it. */
  show(): boolean {
    const { gl, screen } = this, frame = this.frames[this.index]
    if (!gl || !screen || !frame) return false
    const box = screen.getBoundingClientRect(), sx = gl.drawingBufferWidth / innerWidth, sy = gl.drawingBufferHeight / innerHeight
    const scale = Math.min(box.width / frame.w, box.height / frame.h)
    const cx = box.left + box.width / 2, cy = innerHeight - box.top - box.height / 2
    const dx = frame.w * scale / 2, dy = frame.h * scale / 2
    gl.clearBufferfv(gl.COLOR, 0, BACK)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame.image)
    gl.blitFramebuffer(0, 0, frame.w, frame.h, Math.round((cx - dx) * sx), Math.round((cy - dy) * sy), Math.round((cx + dx) * sx), Math.round((cy + dy) * sy), gl.COLOR_BUFFER_BIT, gl.LINEAR)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
    return true
  }
}
