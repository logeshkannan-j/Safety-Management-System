import * as THREE from 'three'
import type { BiggieExpression } from './biggie-mood'

/**
 * Biggie's face, drawn on a canvas texture behind the visor glass.
 *
 * It is a small character rig rather than a set of fixed pictures. Each expression is a target for
 * continuous parameters (eye openness, lid tilt, smiling squint, pupil size, gaze, brow height and angle,
 * mouth curve, opening and width, blush and the LED colour), and the rig eases toward the target, so one
 * face melts into the next. The look follows the SENTRAVA reference art: glowing blue neon ring eyes with
 * a hot white core and a glint, a soft pink "D" smile, and no brows or blush unless an expression needs
 * them. Special eyes (happy arcs, hearts, stars, spirals, shades) cross-fade with a little pop. Smooth
 * blinks, quick glances (saccades) and a syllable-driven talking mouth keep Biggie alive. Authored on a
 * 320 × 230 grid and scaled to the canvas.
 */
export interface FaceState {
  expression: BiggieExpression
  talking: boolean
  time: number
  /** 1 = eyes open, 0 = closed (blink). */
  blink: number
  lookX: number
  lookY: number
}

export interface FaceRig {
  texture: THREE.CanvasTexture
  draw: (state: FaceState, force?: boolean) => void
}

type Ctx = CanvasRenderingContext2D
type Rgb = readonly [number, number, number]
type EyeStyle = 'normal' | 'happy' | 'sleep' | 'heart' | 'star' | 'spiral' | 'shades'
type MouthStyle = 'line' | 'o' | 'grit' | 'wavy' | 'cat'
type Extra = 'sparkle' | 'tear' | 'sweat' | 'question'

const GRID_W = 320
const GRID_H = 230
const LX = 78
const RX = 242
const EY = 100
const MX = 160
const MY = 126
const TAU = Math.PI * 2
/** Size of the off-screen layer one ring eye is painted on (grid units), so lids can cut it and it can glow. */
const EYE_W = 164
const EYE_H = 168

const TONES = {
  blue: [46, 166, 255],
  pink: [255, 98, 166],
  gold: [255, 190, 40],
  red: [255, 66, 58],
  amber: [255, 150, 28],
  violet: [156, 116, 255],
} as const satisfies Record<string, Rgb>

interface FaceParams {
  /** Eye openness 0..1 (the upper lid comes down as it falls). */
  open: number
  /** Extra openness factor for the right eye (asymmetric faces). */
  openR: number
  /** + angry (inner corners low), − worried (outer corners low). */
  lidTilt: number
  /** Lower lids pushed up by a smile, 0..1. */
  squint: number
  size: number
  pupil: number
  browY: number
  /** + angry (inner ends down), − worried (inner ends up). */
  browTilt: number
  /** + left brow up and right brow down. */
  browAsym: number
  browAlpha: number
  /** −1 frown .. 1 smile. */
  mouthCurve: number
  mouthOpen: number
  mouthWidth: number
  /** −1..1 lopsided smirk. */
  mouthSkew: number
  blush: number
  /** Gaze bias that belongs to the expression (added to the live gaze). */
  lookX: number
  lookY: number
  toneR: number
  toneG: number
  toneB: number
}

type ParamKey = keyof FaceParams

const BASE: FaceParams = {
  open: 1, openR: 1, lidTilt: 0, squint: 0, size: 1, pupil: 1,
  browY: 0, browTilt: 0, browAsym: 0, browAlpha: 0,
  mouthCurve: 1, mouthOpen: 0.4, mouthWidth: 0.84, mouthSkew: 0,
  blush: 0, lookX: 0, lookY: 0,
  toneR: TONES.blue[0], toneG: TONES.blue[1], toneB: TONES.blue[2],
}

const KEYS = Object.keys(BASE) as ParamKey[]

const tone = (rgb: Rgb) => ({ toneR: rgb[0], toneG: rgb[1], toneB: rgb[2] })

interface ExpressionSpec {
  eyes: readonly [EyeStyle, EyeStyle]
  mouth: MouthStyle
  params: Partial<FaceParams>
  extras?: readonly Extra[]
  /** Flashing amber/red LEDs (alert). */
  flash?: boolean
  /** Has moving parts (sparkles, tears, hearts, wobbling mouth) that need repainting while it is shown. */
  animated?: boolean
}

const OPEN: readonly [EyeStyle, EyeStyle] = ['normal', 'normal']

const EXPRESSIONS: Record<BiggieExpression, ExpressionSpec> = {
  signature: { eyes: OPEN, mouth: 'line', params: {} },
  happy: {
    eyes: OPEN, mouth: 'line',
    params: { squint: 0.3, mouthOpen: 0.46, mouthWidth: 0.9 },
  },
  joy: {
    eyes: ['happy', 'happy'], mouth: 'line',
    params: { mouthOpen: 0.56, mouthWidth: 0.96 },
  },
  excited: {
    eyes: OPEN, mouth: 'line',
    params: { size: 1.08, squint: 0.12, mouthOpen: 0.5, mouthWidth: 0.8 },
  },
  wink: {
    eyes: ['normal', 'happy'], mouth: 'line',
    params: { squint: 0.12, mouthOpen: 0.46, mouthWidth: 0.88, mouthSkew: 0.14 },
  },
  love: {
    eyes: ['heart', 'heart'], mouth: 'line', animated: true,
    params: { mouthOpen: 0.3, mouthWidth: 0.78, blush: 0.8, ...tone(TONES.pink) },
  },
  star: {
    eyes: ['star', 'star'], mouth: 'line', animated: true,
    params: { mouthOpen: 0.56, mouthWidth: 0.9, ...tone(TONES.gold) },
  },
  surprised: {
    eyes: OPEN, mouth: 'o',
    params: { size: 1.14, mouthOpen: 0.62, mouthWidth: 0.42, mouthCurve: 0 },
  },
  sad: {
    eyes: OPEN, mouth: 'line', extras: ['tear'], animated: true,
    params: {
      open: 0.84, lidTilt: -0.8, browAlpha: 0.9, browY: 0.15, browTilt: -0.95,
      mouthCurve: -0.75, mouthOpen: 0, mouthWidth: 0.5, lookY: 0.35,
    },
  },
  angry: {
    eyes: OPEN, mouth: 'grit', animated: true,
    params: {
      open: 0.74, lidTilt: 0.9, browAlpha: 0.9, browY: -0.6, browTilt: 1,
      mouthCurve: -0.2, mouthOpen: 0, mouthWidth: 0.75, ...tone(TONES.red),
    },
  },
  confused: {
    eyes: OPEN, mouth: 'wavy', extras: ['question', 'sweat'], animated: true,
    params: { openR: 0.6, browAlpha: 0.9, browAsym: 0.95, mouthWidth: 0.7, mouthCurve: 0, mouthOpen: 0, lookX: -0.3, lookY: -0.4 },
  },
  thinking: {
    eyes: OPEN, mouth: 'line',
    params: { open: 0.9, mouthCurve: 0.2, mouthSkew: -0.6, mouthWidth: 0.46, mouthOpen: 0, lookX: 0.55, lookY: -0.62 },
  },
  sleepy: {
    eyes: ['sleep', 'sleep'], mouth: 'o', animated: true,
    params: { mouthOpen: 0.2, mouthWidth: 0.34, mouthCurve: 0 },
  },
  dizzy: {
    eyes: ['spiral', 'spiral'], mouth: 'wavy', animated: true,
    params: { mouthWidth: 0.8, mouthCurve: 0, mouthOpen: 0, ...tone(TONES.violet) },
  },
  alert: {
    eyes: OPEN, mouth: 'o', flash: true, animated: true,
    params: { size: 1.08, mouthOpen: 0.42, mouthWidth: 0.46, mouthCurve: 0, ...tone(TONES.amber) },
  },
  listening: {
    eyes: OPEN, mouth: 'line',
    params: { size: 1.06, mouthOpen: 0.16, mouthWidth: 0.6, lookX: 0.12, lookY: -0.12 },
  },
  cool: {
    eyes: ['shades', 'shades'], mouth: 'line', animated: true,
    params: { mouthCurve: 0.65, mouthSkew: 0.85, mouthWidth: 0.75, mouthOpen: 0 },
  },
  focused: {
    eyes: OPEN, mouth: 'line',
    params: { open: 0.66, mouthCurve: 0.3, mouthWidth: 0.5, mouthOpen: 0 },
  },
  shy: {
    eyes: OPEN, mouth: 'cat', extras: ['sweat'], animated: true,
    params: { open: 0.86, squint: 0.3, blush: 0.9, mouthWidth: 0.6, mouthCurve: 0.5, mouthOpen: 0, lookX: -0.45, lookY: 0.5 },
  },
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const css = (c: Rgb, alpha = 1) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${alpha})`
const WHITE: Rgb = [255, 255, 255]
const easeOutBack = (x: number) => {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2
}

interface EyeLayer {
  canvas: HTMLCanvasElement
  ctx: Ctx
  /** Pixels per grid unit. */
  scale: number
}

interface FrameInput {
  p: FaceParams
  eyes: readonly [EyeStyle, EyeStyle]
  prevEyes: readonly [EyeStyle, EyeStyle]
  eyeMix: number
  mouth: MouthStyle
  extras: readonly Extra[]
  time: number
  blink: number
  lookX: number
  lookY: number
}

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2))
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function glowStroke(ctx: Ctx, color: string, glow: string, width: number, blur: number) {
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = width
  ctx.shadowColor = glow
  ctx.shadowBlur = blur
}

// ---------- Screen backlight and cheeks ----------

function paintBacklight(ctx: Ctx, toneRgb: Rgb) {
  // A soft glow behind the features that fades out before the edges, so the visor never shows a hard card.
  const glow = ctx.createRadialGradient(MX, EY + 20, 8, MX, EY + 20, 190)
  glow.addColorStop(0, css(mix([8, 22, 56], toneRgb, 0.14), 0.5))
  glow.addColorStop(0.55, css([4, 12, 32], 0.26))
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, GRID_W, GRID_H)
}

function paintBlush(ctx: Ctx, amount: number) {
  if (amount < 0.02) return
  for (const x of [LX - 30, RX + 30]) {
    const gradient = ctx.createRadialGradient(x, EY + 52, 1, x, EY + 52, 30)
    gradient.addColorStop(0, `rgba(255, 112, 162, ${0.8 * amount})`)
    gradient.addColorStop(0.55, `rgba(255, 96, 150, ${0.38 * amount})`)
    gradient.addColorStop(1, 'rgba(255, 96, 150, 0)')
    ctx.fillStyle = gradient
    ctx.save()
    ctx.translate(x, EY + 52)
    ctx.scale(1, 0.52)
    ctx.translate(-x, -(EY + 52))
    ctx.fillRect(x - 32, EY + 52 - 32, 64, 64)
    ctx.restore()
  }
}

// ---------- Eyes ----------

/**
 * Neon ring eye (the reference art's look): a glowing blue tube with a hot white core, a faint inner haze
 * and a glint. Blinks and narrowed looks squash the ring; angry or sad tilts and smiling squints cut it
 * with lids. Painted on its own layer so the cut ring can still glow.
 */
function paintNormalEye(target: Ctx, layer: EyeLayer, cx: number, side: -1 | 1, p: FaceParams, open: number, lookX: number, lookY: number, toneRgb: Rgb) {
  const e = layer.ctx
  const k = layer.scale
  const ox = EYE_W / 2
  const oy = EYE_H / 2
  const r = 42 * p.size
  const thick = 15 * p.size
  const gx = lookX * 11
  const gy = lookY * 8
  const ry = r * clamp(open, 0, 1)
  const core = mix(toneRgb, WHITE, 0.82)

  if (open < 0.16) {
    // Closed: a short glowing line where the ring has squashed flat.
    target.save()
    glowStroke(target, css(mix(toneRgb, WHITE, 0.2)), css(toneRgb, 0.95), 12, 18)
    target.beginPath()
    target.moveTo(cx - r * 0.95 + gx, EY + 3 + gy)
    target.quadraticCurveTo(cx + gx, EY + 9 + gy, cx + r * 0.95 + gx, EY + 3 + gy)
    target.stroke()
    target.shadowBlur = 0
    target.lineWidth = 4
    target.strokeStyle = css(core)
    target.stroke()
    target.restore()
    return
  }

  e.setTransform(1, 0, 0, 1, 0, 0)
  e.clearRect(0, 0, layer.canvas.width, layer.canvas.height)
  e.setTransform(k, 0, 0, k, 0, 0)

  const ex = ox + gx
  const ey = oy + gy
  const reach = ry + thick
  // Lids: tilted upper lids for angry/sad, a domed lower lid for a smile.
  const tilt = p.lidTilt
  const top = (u: number) => ey - reach - 2 + (Math.abs(tilt) > 0.02 ? reach * 0.42 + tilt * 15 * (-side * u) : 0)
  const bottom = (u: number) => ey + reach + 2 - p.squint * reach * 2 * (0.62 - 0.3 * u * u)
  e.save()
  e.beginPath()
  const steps = 16
  for (let i = 0; i <= steps; i += 1) {
    const u = -1 + (2 * i) / steps
    const x = ex + u * (r + thick)
    if (i === 0) e.moveTo(x, top(u))
    else e.lineTo(x, top(u))
  }
  for (let i = steps; i >= 0; i -= 1) {
    const u = -1 + (2 * i) / steps
    e.lineTo(ex + u * (r + thick), bottom(u))
  }
  e.closePath()
  e.clip()

  // A faint haze inside the ring so it reads as a lit lens, not a hole.
  const haze = e.createRadialGradient(ex, ey, 1, ex, ey, r)
  haze.addColorStop(0, css(toneRgb, 0.2))
  haze.addColorStop(1, css(toneRgb, 0.04))
  e.fillStyle = haze
  e.beginPath()
  e.ellipse(ex, ey, r, ry, 0, 0, TAU)
  e.fill()

  // The neon tube: a coloured body, then a hot white core.
  e.beginPath()
  e.ellipse(ex, ey, r, ry, 0, 0, TAU)
  e.lineWidth = thick
  e.strokeStyle = css(mix(toneRgb, WHITE, 0.12))
  e.stroke()
  e.lineWidth = thick * 0.42
  e.strokeStyle = css(core)
  e.stroke()

  // Glint on the upper-left of the ring.
  e.fillStyle = 'rgba(255, 255, 255, 0.96)'
  e.beginPath()
  e.ellipse(ex - r * 0.52, ey - ry * 0.6, thick * 0.34, thick * 0.22, -0.7, 0, TAU)
  e.fill()
  e.restore()

  target.save()
  target.shadowColor = css(toneRgb, 0.95)
  target.shadowBlur = 22
  target.drawImage(layer.canvas, 0, 0, layer.canvas.width, layer.canvas.height, cx - ox, EY - oy, EYE_W, EYE_H)
  target.shadowBlur = 8
  target.globalAlpha *= 0.55
  target.drawImage(layer.canvas, 0, 0, layer.canvas.width, layer.canvas.height, cx - ox, EY - oy, EYE_W, EYE_H)
  target.restore()
}

function paintArcEye(ctx: Ctx, cx: number, happy: boolean, p: FaceParams, toneRgb: Rgb) {
  const w = 40 * p.size
  const path = () => {
    ctx.beginPath()
    if (happy) {
      ctx.moveTo(cx - w, EY + 14)
      ctx.quadraticCurveTo(cx, EY - 44, cx + w, EY + 14)
    } else {
      ctx.moveTo(cx - w, EY + 4)
      ctx.quadraticCurveTo(cx, EY + 32, cx + w, EY + 4)
    }
  }
  ctx.save()
  glowStroke(ctx, css(mix(toneRgb, WHITE, 0.12)), css(toneRgb, 0.95), 14, 22)
  path()
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.lineWidth = 6
  ctx.strokeStyle = css(mix(toneRgb, WHITE, 0.82))
  path()
  ctx.stroke()
  ctx.restore()
}

function heartPath(ctx: Ctx, x: number, y: number, size: number) {
  const s = size / 30
  ctx.beginPath()
  ctx.moveTo(x, y + 26 * s)
  ctx.bezierCurveTo(x - 36 * s, y + 4 * s, x - 26 * s, y - 26 * s, x, y - 10 * s)
  ctx.bezierCurveTo(x + 26 * s, y - 26 * s, x + 36 * s, y + 4 * s, x, y + 26 * s)
  ctx.closePath()
}

function paintHeartEye(ctx: Ctx, cx: number, time: number, phase: number, p: FaceParams) {
  const pulse = (1 + Math.sin(time * 7 + phase) * 0.09) * p.size
  ctx.save()
  ctx.translate(cx, EY)
  ctx.scale(pulse, pulse)
  const fill = ctx.createLinearGradient(0, -30, 0, 30)
  fill.addColorStop(0, '#ffb3d6')
  fill.addColorStop(1, '#ff2f86')
  ctx.fillStyle = fill
  ctx.shadowColor = 'rgba(255, 61, 139, 0.95)'
  ctx.shadowBlur = 20
  heartPath(ctx, 0, -2, 40)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.beginPath()
  ctx.ellipse(-14, -14, 8, 5, -0.6, 0, TAU)
  ctx.fill()
  ctx.restore()
}

function starPath(ctx: Ctx, x: number, y: number, outer: number, inner: number, rotation: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner
    const angle = rotation - Math.PI / 2 + (i * Math.PI) / 5
    const px = x + Math.cos(angle) * radius
    const py = y + Math.sin(angle) * radius
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

function paintStarEye(ctx: Ctx, cx: number, time: number, phase: number, p: FaceParams) {
  const scale = (1 + Math.sin(time * 6 + phase) * 0.08) * p.size
  ctx.save()
  const fill = ctx.createRadialGradient(cx - 8, EY - 10, 2, cx, EY, 44)
  fill.addColorStop(0, '#fffbe0')
  fill.addColorStop(0.45, '#ffd84a')
  fill.addColorStop(1, '#ff9d00')
  ctx.fillStyle = fill
  ctx.shadowColor = 'rgba(255, 170, 20, 0.95)'
  ctx.shadowBlur = 22
  starPath(ctx, cx, EY, 42 * scale, 18 * scale, Math.sin(time * 1.4 + phase) * 0.25)
  ctx.fill()
  ctx.restore()
}

function paintSpiralEye(ctx: Ctx, cx: number, time: number, dir: 1 | -1, toneRgb: Rgb) {
  ctx.save()
  ctx.translate(cx, EY)
  ctx.rotate(time * 5 * dir)
  glowStroke(ctx, css(mix(toneRgb, WHITE, 0.45)), css(toneRgb, 0.95), 7, 16)
  ctx.beginPath()
  for (let i = 0; i <= 80; i += 1) {
    const t = i / 80
    const angle = t * Math.PI * 5.2
    const radius = 3 + t * 32
    const px = Math.cos(angle) * radius
    const py = Math.sin(angle) * radius
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()
  ctx.restore()
}

function paintShades(ctx: Ctx, time: number) {
  ctx.save()
  const lens = ctx.createLinearGradient(0, EY - 24, 0, EY + 28)
  lens.addColorStop(0, '#2a3f6e')
  lens.addColorStop(0.45, '#0b1328')
  lens.addColorStop(1, '#03060d')
  ctx.fillStyle = lens
  ctx.strokeStyle = '#eaf6ff'
  ctx.lineWidth = 5
  ctx.shadowColor = 'rgba(92, 200, 255, 0.9)'
  ctx.shadowBlur = 14
  for (const cx of [LX, RX]) {
    ctx.beginPath()
    ctx.moveTo(cx - 44, EY - 24)
    ctx.lineTo(cx + 44, EY - 24)
    ctx.lineTo(cx + 36, EY + 16)
    ctx.quadraticCurveTo(cx, EY + 32, cx - 36, EY + 16)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(LX + 44, EY - 18)
  ctx.lineTo(RX - 44, EY - 18)
  ctx.stroke()
  // Glint sweeping across the lenses.
  const sweep = ((time * 0.6) % 1.6) - 0.3
  ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.lineWidth = 7
  for (const cx of [LX, RX]) {
    const x = cx - 36 + sweep * 74
    if (x < cx - 38 || x > cx + 30) continue
    ctx.beginPath()
    ctx.moveTo(x, EY + 12)
    ctx.lineTo(x + 15, EY - 18)
    ctx.stroke()
  }
  ctx.restore()
}

function paintEye(ctx: Ctx, layer: EyeLayer, style: EyeStyle, index: 0 | 1, frame: FrameInput, toneRgb: Rgb, alpha: number, pop: number) {
  if (alpha <= 0.01 || style === 'shades') return
  const { p, time } = frame
  const cx = index === 0 ? LX : RX
  const side: -1 | 1 = index === 0 ? -1 : 1
  ctx.save()
  ctx.globalAlpha = alpha
  if (pop !== 1) {
    ctx.translate(cx, EY)
    ctx.scale(pop, pop)
    ctx.translate(-cx, -EY)
  }
  switch (style) {
    case 'normal': {
      const open = clamp(p.open * (index === 1 ? p.openR : 1), 0, 1) * frame.blink
      paintNormalEye(ctx, layer, cx, side, p, open, frame.lookX, frame.lookY, toneRgb)
      break
    }
    case 'happy':
      paintArcEye(ctx, cx, true, p, toneRgb)
      break
    case 'sleep':
      paintArcEye(ctx, cx, false, p, toneRgb)
      break
    case 'heart':
      paintHeartEye(ctx, cx, time, index * 0.8, p)
      break
    case 'star':
      paintStarEye(ctx, cx, time, index * 1.2, p)
      break
    case 'spiral':
      paintSpiralEye(ctx, cx, time, index === 0 ? 1 : -1, toneRgb)
      break
  }
  ctx.restore()
}

function paintBrows(ctx: Ctx, p: FaceParams, toneRgb: Rgb) {
  if (p.browAlpha < 0.02) return
  ctx.save()
  ctx.globalAlpha = p.browAlpha
  glowStroke(ctx, css(mix(toneRgb, WHITE, 0.62)), css(toneRgb, 0.9), 9, 12)
  for (const side of [-1, 1] as const) {
    const cx = side < 0 ? LX : RX
    const lift = p.browY * 11 + (side < 0 ? 1 : -1) * p.browAsym * 9
    const baseY = EY - 52 * p.size - 18 - lift
    const outerX = cx + side * 25
    const innerX = cx - side * 25
    const innerY = baseY + p.browTilt * 9
    const outerY = baseY - p.browTilt * 5
    ctx.beginPath()
    ctx.moveTo(outerX, outerY)
    ctx.quadraticCurveTo(cx, Math.min(innerY, outerY) - 6 + Math.abs(p.browTilt) * 3, innerX, innerY)
    ctx.stroke()
  }
  ctx.restore()
}

// ---------- Mouths ----------

const MOUTH_LINE = '#f2fbff'
const MOUTH_PINK: Rgb = [255, 106, 158]
const MOUTH_EDGE = 'rgba(255, 230, 240, 0.95)'

function mouthInterior(ctx: Ctx, top: number, bottom: number) {
  const fill = ctx.createLinearGradient(0, top, 0, bottom)
  fill.addColorStop(0, '#fff5f9')
  fill.addColorStop(0.3, '#ffc0d5')
  fill.addColorStop(0.72, '#ff6e9e')
  fill.addColorStop(1, '#de3f78')
  return fill
}

/** The reference art's smile: a glowing pink "D" (flat upper lip, round bottom) that opens as Biggie talks. */
function paintLineMouth(ctx: Ctx, p: FaceParams) {
  const half = 36 * p.mouthWidth
  const c = p.mouthCurve
  const o = p.mouthOpen
  const k = p.mouthSkew
  const lx = MX - half
  const rx = MX + half
  const ly = MY - c * 8 + k * 7
  const ry = MY - c * 8 - k * 7
  const ux = MX + k * 5
  if (o < 0.07) {
    // Closed: a soft glowing smile (or frown) line.
    ctx.save()
    glowStroke(ctx, '#ffe4ef', css(MOUTH_PINK, 0.85), 7, 12)
    ctx.beginPath()
    ctx.moveTo(lx, ly)
    ctx.quadraticCurveTo(ux, MY + c * 14, rx, ry)
    ctx.stroke()
    ctx.restore()
    return
  }
  const uy = MY + c * 3
  const by = MY + c * 12 + o * 50
  const outline = () => {
    ctx.beginPath()
    ctx.moveTo(lx, ly)
    ctx.quadraticCurveTo(ux, uy, rx, ry)
    ctx.bezierCurveTo(rx + 1, ry * 0.45 + by * 0.55, ux + half * 0.62, by, ux, by)
    ctx.bezierCurveTo(ux - half * 0.62, by, lx - 1, ly * 0.45 + by * 0.55, lx, ly)
    ctx.closePath()
  }
  ctx.save()
  outline()
  ctx.fillStyle = mouthInterior(ctx, Math.min(ly, ry), by)
  ctx.shadowColor = css(MOUTH_PINK, 0.9)
  ctx.shadowBlur = 16
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.clip()
  // Tongue.
  const tongueY = by - 3 - o * 5
  const tongue = ctx.createRadialGradient(ux, tongueY, 1, ux, tongueY, half * 0.62)
  tongue.addColorStop(0, 'rgba(255, 150, 186, 0.95)')
  tongue.addColorStop(1, 'rgba(255, 120, 160, 0)')
  ctx.fillStyle = tongue
  ctx.beginPath()
  ctx.ellipse(ux, tongueY, half * 0.58, 5 + o * 10, 0, 0, TAU)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.lineWidth = 2.6
  ctx.strokeStyle = MOUTH_EDGE
  outline()
  ctx.stroke()
  ctx.restore()
}

function paintOMouth(ctx: Ctx, p: FaceParams) {
  const ry = 8 + p.mouthOpen * 19
  const rx = ry * (0.6 + p.mouthWidth * 0.55)
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(MX, MY + 4, rx, ry, 0, 0, TAU)
  ctx.fillStyle = mouthInterior(ctx, MY + 4 - ry, MY + 4 + ry)
  ctx.shadowColor = css(MOUTH_PINK, 0.9)
  ctx.shadowBlur = 14
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.lineWidth = 2.6
  ctx.strokeStyle = MOUTH_EDGE
  ctx.stroke()
  ctx.restore()
}

function paintGritMouth(ctx: Ctx, time: number, toneRgb: Rgb) {
  const shake = Math.sin(time * 40) * 1.2
  ctx.save()
  roundRectPath(ctx, MX - 32 + shake, MY - 10, 64, 22, 8)
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = css(toneRgb, 0.9)
  ctx.shadowBlur = 14
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(60, 18, 24, 0.7)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(MX - 32 + shake, MY + 1)
  ctx.lineTo(MX + 32 + shake, MY + 1)
  for (const x of [-16, 0, 16]) {
    ctx.moveTo(MX + x + shake, MY - 9)
    ctx.lineTo(MX + x + shake, MY + 11)
  }
  ctx.stroke()
  ctx.restore()
}

function paintWavyMouth(ctx: Ctx, p: FaceParams, time: number, toneRgb: Rgb) {
  const width = 66 * p.mouthWidth
  ctx.save()
  glowStroke(ctx, MOUTH_LINE, css(toneRgb, 0.85), 7, 12)
  ctx.beginPath()
  for (let i = 0; i <= 28; i += 1) {
    const t = i / 28
    const x = MX - width / 2 + t * width
    const y = MY + Math.sin(t * Math.PI * 3 + time * 6) * 5
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
}

/** Cute "ω" mouth. */
function paintCatMouth(ctx: Ctx, p: FaceParams, toneRgb: Rgb) {
  const half = 24 * p.mouthWidth + 6
  ctx.save()
  glowStroke(ctx, MOUTH_LINE, css(toneRgb, 0.85), 7, 12)
  ctx.beginPath()
  ctx.moveTo(MX - half, MY - 6)
  ctx.quadraticCurveTo(MX - half / 2, MY + 12, MX, MY - 2)
  ctx.quadraticCurveTo(MX + half / 2, MY + 12, MX + half, MY - 6)
  ctx.stroke()
  ctx.restore()
}

// ---------- Extras ----------

function sparklePath(ctx: Ctx, x: number, y: number, size: number) {
  ctx.beginPath()
  ctx.moveTo(x, y - size)
  ctx.quadraticCurveTo(x + size * 0.18, y - size * 0.18, x + size, y)
  ctx.quadraticCurveTo(x + size * 0.18, y + size * 0.18, x, y + size)
  ctx.quadraticCurveTo(x - size * 0.18, y + size * 0.18, x - size, y)
  ctx.quadraticCurveTo(x - size * 0.18, y - size * 0.18, x, y - size)
  ctx.closePath()
}

function paintSparkles(ctx: Ctx, time: number, toneRgb: Rgb) {
  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = css(toneRgb, 0.95)
  ctx.shadowBlur = 12
  const spots: [number, number, number, number][] = [[RX + 54, EY - 50, 12, 0], [LX - 56, EY - 38, 8, 1.7], [RX + 38, EY - 72, 6, 3.1]]
  for (const [x, y, size, phase] of spots) {
    const s = size * (0.55 + Math.abs(Math.sin(time * 4 + phase)) * 0.55)
    sparklePath(ctx, x, y, s)
    ctx.fill()
  }
  ctx.restore()
}

function dropPath(ctx: Ctx, x: number, y: number, size: number) {
  ctx.beginPath()
  ctx.moveTo(x, y - size * 1.4)
  ctx.bezierCurveTo(x + size * 0.9, y - size * 0.2, x + size, y + size * 0.9, x, y + size)
  ctx.bezierCurveTo(x - size, y + size * 0.9, x - size * 0.9, y - size * 0.2, x, y - size * 1.4)
  ctx.closePath()
}

function paintTear(ctx: Ctx, time: number) {
  const fall = (time * 0.7) % 1
  ctx.save()
  ctx.globalAlpha = 1 - fall * 0.75
  ctx.fillStyle = '#9fe6ff'
  ctx.shadowColor = 'rgba(64, 190, 255, 0.95)'
  ctx.shadowBlur = 12
  dropPath(ctx, LX - 18, EY + 44 + fall * 62, 8)
  ctx.fill()
  ctx.restore()
}

function paintSweat(ctx: Ctx, time: number) {
  const bob = Math.sin(time * 3) * 2
  const x = 38
  const y = 46 + bob
  ctx.save()
  const fill = ctx.createLinearGradient(0, y - 16, 0, y + 12)
  fill.addColorStop(0, '#e6f8ff')
  fill.addColorStop(1, '#6ccfff')
  ctx.fillStyle = fill
  ctx.shadowColor = 'rgba(80, 190, 255, 0.85)'
  ctx.shadowBlur = 10
  dropPath(ctx, x, y, 11)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.beginPath()
  ctx.ellipse(x - 3.5, y - 2, 2.5, 4.5, 0.3, 0, TAU)
  ctx.fill()
  ctx.restore()
}

function paintQuestion(ctx: Ctx, time: number) {
  ctx.save()
  ctx.translate(284, 46 + Math.sin(time * 3) * 4)
  ctx.rotate(Math.sin(time * 2) * 0.2)
  ctx.font = '900 46px "Segoe UI", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffd45c'
  ctx.shadowColor = 'rgba(255, 170, 31, 0.95)'
  ctx.shadowBlur = 16
  ctx.fillText('?', 0, 0)
  ctx.restore()
}

// ---------- Whole face ----------

function paintFace(ctx: Ctx, layer: EyeLayer, width: number, height: number, frame: FrameInput) {
  const { p, time } = frame
  const toneRgb: Rgb = [p.toneR, p.toneG, p.toneB]
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.setTransform(width / GRID_W, 0, 0, height / GRID_H, 0, 0)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalAlpha = 1

  paintBacklight(ctx, toneRgb)
  paintBlush(ctx, p.blush)

  const mixing = frame.eyeMix < 1
  const popIn = 0.72 + 0.28 * easeOutBack(frame.eyeMix)
  for (const index of [0, 1] as const) {
    const now = frame.eyes[index]
    const before = frame.prevEyes[index]
    if (mixing && before !== now) {
      paintEye(ctx, layer, before, index, frame, toneRgb, 1 - frame.eyeMix, 1 - 0.22 * frame.eyeMix)
      paintEye(ctx, layer, now, index, frame, toneRgb, frame.eyeMix, popIn)
    } else {
      paintEye(ctx, layer, now, index, frame, toneRgb, 1, 1)
    }
  }
  const shadesNow = frame.eyes[0] === 'shades'
  const shadesBefore = frame.prevEyes[0] === 'shades'
  if (shadesNow || (mixing && shadesBefore)) {
    ctx.save()
    ctx.globalAlpha = shadesNow ? (mixing ? frame.eyeMix : 1) : 1 - frame.eyeMix
    paintShades(ctx, time)
    ctx.restore()
  }
  if (!shadesNow) paintBrows(ctx, p, toneRgb)

  ctx.save()
  switch (frame.mouth) {
    case 'o':
      paintOMouth(ctx, p)
      break
    case 'grit':
      paintGritMouth(ctx, time, toneRgb)
      break
    case 'wavy':
      paintWavyMouth(ctx, p, time, toneRgb)
      break
    case 'cat':
      paintCatMouth(ctx, p, toneRgb)
      break
    default:
      paintLineMouth(ctx, p)
  }
  ctx.restore()

  for (const extra of frame.extras) {
    if (extra === 'sparkle') paintSparkles(ctx, time, toneRgb)
    else if (extra === 'tear') paintTear(ctx, time)
    else if (extra === 'sweat') paintSweat(ctx, time)
    else if (extra === 'question') paintQuestion(ctx, time)
  }
}

function makeEyeLayer(scale: number): EyeLayer | null {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(EYE_W * scale)
  canvas.height = Math.ceil(EYE_H * scale)
  const ctx = canvas.getContext('2d')
  return ctx ? { canvas, ctx, scale } : null
}

function targetParams(spec: ExpressionSpec, time: number): FaceParams {
  const target: FaceParams = { ...BASE, ...spec.params }
  if (spec.flash) Object.assign(target, tone(Math.sin(time * 10) > 0 ? TONES.red : TONES.amber))
  return target
}

/** Paint an expression straight away, without easing (previews and tests). */
export function drawFace(ctx: Ctx, width: number, height: number, state: FaceState) {
  const spec = EXPRESSIONS[state.expression] ?? EXPRESSIONS.signature
  const layer = makeEyeLayer(width / GRID_W)
  if (!layer) return
  const p = targetParams(spec, state.time)
  paintFace(ctx, layer, width, height, {
    p, eyes: spec.eyes, prevEyes: spec.eyes, eyeMix: 1, mouth: spec.mouth, extras: spec.extras ?? [], time: state.time,
    blink: state.blink, lookX: clamp(state.lookX + p.lookX, -1, 1), lookY: clamp(state.lookY + p.lookY, -1, 1),
  })
}

export function makeFaceRig(minIntervalSeconds = 0.042): FaceRig {
  const canvas = document.createElement('canvas')
  canvas.width = 448
  canvas.height = 322
  const ctx = canvas.getContext('2d')
  const layer = makeEyeLayer(canvas.width / GRID_W)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.minFilter = THREE.LinearFilter
  texture.generateMipmaps = false

  const current: FaceParams = { ...BASE }
  let eyes: readonly [EyeStyle, EyeStyle] = OPEN
  let prevEyes: readonly [EyeStyle, EyeStyle] = OPEN
  let eyeMix = 1
  let blink = 1
  let lastTime = -1
  let lastDraw = -Infinity
  let lastKey = ''
  let painted = false
  const saccade = { x: 0, y: 0, tx: 0, ty: 0, nextAt: 0 }

  return {
    texture,
    draw(state, force = false) {
      if (!ctx || !layer) return
      const time = state.time
      if (!force && painted && time - lastDraw < minIntervalSeconds) return
      const dt = lastTime < 0 ? 1 : clamp(time - lastTime, 0, 0.25)
      lastTime = time
      const spec = EXPRESSIONS[state.expression] ?? EXPRESSIONS.signature
      const jump = force || !painted

      if (spec.eyes[0] !== eyes[0] || spec.eyes[1] !== eyes[1]) {
        prevEyes = eyes
        eyes = spec.eyes
        eyeMix = jump ? 1 : 0
      }
      eyeMix = Math.min(1, eyeMix + dt / 0.18)

      // Saccades: small quick glances every second or two.
      if (time >= saccade.nextAt) {
        saccade.tx = (Math.random() - 0.5) * 0.5
        saccade.ty = (Math.random() - 0.5) * 0.3
        saccade.nextAt = time + 0.7 + Math.random() * 2.2
      }
      const snap = jump ? 1 : 1 - Math.exp(-dt * 30)
      saccade.x += (saccade.tx - saccade.x) * snap
      saccade.y += (saccade.ty - saccade.y) * snap

      const target = targetParams(spec, time)
      const ease = jump ? 1 : 1 - Math.exp(-dt * 11)
      const toneEase = jump || spec.flash ? 1 : 1 - Math.exp(-dt * 8)
      for (const key of KEYS) {
        const rate = key === 'toneR' || key === 'toneG' || key === 'toneB' ? toneEase : ease
        current[key] += (target[key] - current[key]) * rate
      }
      blink += (state.blink - blink) * (jump ? 1 : 1 - Math.exp(-dt * 34))

      const p: FaceParams = { ...current }
      const talking = state.talking && spec.eyes[0] !== 'sleep' && spec.eyes[0] !== 'spiral'
      if (talking) {
        // Syllables: the mouth opens and closes with a natural, uneven rhythm.
        const syllable = Math.abs(Math.sin(time * 10.5)) * (0.55 + 0.45 * Math.sin(time * 3.3 + Math.sin(time * 1.7) * 2))
        p.mouthOpen = 0.1 + Math.max(0, syllable) * 0.62
        p.mouthWidth = current.mouthWidth * (0.84 + 0.2 * Math.sin(time * 6.1))
        p.mouthCurve = Math.max(0.25, current.mouthCurve)
      }
      const lookX = clamp(state.lookX + p.lookX + saccade.x, -1, 1)
      const lookY = clamp(state.lookY + p.lookY + saccade.y, -1, 1)

      // Skip repainting a face that has not visibly changed.
      const key = `${state.expression}|${Math.round(blink * 20)}|${Math.round(lookX * 40)}|${Math.round(lookY * 40)}|${KEYS.map((name) => Math.round(current[name] * 100)).join(',')}`
      if (!force && painted && !talking && !spec.animated && eyeMix >= 1 && key === lastKey) return
      lastKey = key
      lastDraw = time
      painted = true
      paintFace(ctx, layer, canvas.width, canvas.height, {
        p, eyes, prevEyes, eyeMix, mouth: talking && spec.mouth !== 'line' ? 'line' : spec.mouth, extras: spec.extras ?? [], time, blink, lookX, lookY,
      })
      texture.needsUpdate = true
    },
  }
}
