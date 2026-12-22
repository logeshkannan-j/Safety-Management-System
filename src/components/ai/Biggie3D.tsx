import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { cn } from '../../lib/utils'
import { BiggieBadge } from './BiggieBadge'
import { makeFaceRig } from './biggie-face'
import { BIGGIE_MOODS, expressionForMood, useBiggieMood, type BiggieExpression, type BiggieMood } from './biggie-mood'
import { ANGLE_KEYS, BASE_POSE, POSE_KEYS, targetPose, type Pose } from './biggie-poses'
import { BIGGIE_PALETTE, type BiggiePalette } from './biggie-style'

export type Biggie3DModelStatus = 'procedural' | 'glb' | 'fallback'

interface Biggie3DProps {
  /** Pixel size, or `full` for a responsive square that fills its parent. */
  size?: number | 'full'
  /** Explicit width/height in pixels for non-square slots (overrides `size`). */
  width?: number
  height?: number
  className?: string
  /** Force a mood (hover previews, the workspace mood picker, the roaming companion). Omit to follow live chat state. */
  mood?: BiggieMood
  /** Force a face expression; by default each mood brings its own. */
  expression?: BiggieExpression
  /**
   * `full` shows the whole robot on its glowing platform; `bust` frames the hard hat, face and shoulders
   * for small slots; `stage` shows the whole robot standing free (no platform) with room above for stunts.
   */
  view?: 'full' | 'bust' | 'stage'
  /** Extra body turn in radians (0 faces the viewer, +1.2 faces the viewer's right) — used while walking. */
  heading?: number
  /** Direction Biggie is travelling across the screen (−1 left, +1 right), for cartwheels and flights. */
  travel?: -1 | 0 | 1
  /** Follow the cursor over this element (`host`), anywhere on the page (`window`), or not at all. */
  lookAtPointer?: 'host' | 'window' | 'none'
  /** Optional GLB/GLTF URL. When omitted, the live procedural Three.js companion is rendered. */
  modelUrl?: string | null
  paused?: boolean
  onModelStatus?: (status: Biggie3DModelStatus) => void
  /** Called once the first frame is on screen (after the shaders compile), so a caller can start an entrance. */
  onReady?: () => void
  /** A point on the page (client pixels) to turn and look at, such as where the person just tapped. */
  focusPoint?: { x: number; y: number } | null
  /** Accessible description; defaults to a description of Biggie. */
  label?: string
}

const DOWN = new THREE.Vector3(0, -1, 0)

function makeShadowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 62)
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.62)')
    gradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.26)')
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const MARK_URL = `${import.meta.env.BASE_URL}brand/sentrava-mark.png`
let markPromise: Promise<HTMLImageElement | null> | null = null

/** The SENTRAVA mark (hard hat over an S ribbon), loaded once and shared by every Biggie on the page. */
function loadMark(): Promise<HTMLImageElement | null> {
  if (!markPromise) {
    markPromise = new Promise((resolve) => {
      const image = new Image()
      image.decoding = 'async'
      image.onload = () => resolve(image)
      image.onerror = () => resolve(null)
      image.src = MARK_URL
    })
  }
  return markPromise
}

/** Stand-in while the mark loads (or if it cannot): a slanted S. */
function drawSLetter(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.transform(1, 0, -0.16, 1, size * 0.06, 0)
  ctx.font = `900 ${size}px "Arial Black", "Segoe UI Black", Impact, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText('S', 0, size * 0.04)
  ctx.restore()
}

/** Draw the mark centred at (x, y), `size` px square: tinted to one colour, or in its own colours when `color` is null. */
function drawMark(ctx: CanvasRenderingContext2D, image: HTMLImageElement | null, x: number, y: number, size: number, color: string | null) {
  if (!image) {
    drawSLetter(ctx, x, y, size * 0.86, color ?? '#FFC21F')
    return
  }
  if (!color) {
    ctx.drawImage(image, x - size / 2, y - size / 2, size, size)
    return
  }
  const tint = document.createElement('canvas')
  tint.width = Math.ceil(size)
  tint.height = Math.ceil(size)
  const tintCtx = tint.getContext('2d')
  if (!tintCtx) return
  tintCtx.drawImage(image, 0, 0, tint.width, tint.height)
  tintCtx.globalCompositeOperation = 'source-in'
  tintCtx.fillStyle = color
  tintCtx.fillRect(0, 0, tint.width, tint.height)
  ctx.drawImage(tint, x - size / 2, y - size / 2, size, size)
}

/** A canvas texture painted by `draw`; with `withMark` it is repainted once the SENTRAVA mark has loaded. */
function paintedTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, image: HTMLImageElement | null) => void,
  { withMark = true, color = true }: { withMark?: boolean; color?: boolean } = {},
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  texture.anisotropy = 4
  const paint = (image: HTMLImageElement | null) => {
    if (!ctx) return
    ctx.clearRect(0, 0, width, height)
    draw(ctx, image)
    texture.needsUpdate = true
  }
  paint(null)
  if (withMark) {
    void loadMark().then((image) => {
      if (image) paint(image)
    })
  }
  return texture
}

/**
 * Layout of the vest's print, in texture pixels: u runs round the body with the front at the centre, v from
 * the collar (top) down to the hem. The V-neck is cut out of the same texture space.
 */
const VEST_TEX = { width: 1024, height: 320, neckHalf: 74, neckDepth: 150 }

function makeLogos() {
  const ink = '#0B0C10'
  const yellow = '#FFC21F'
  const wordmark = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, color: string, maxWidth: number) => {
    ctx.font = `800 ${px}px "Segoe UI", Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    ctx.fillText(text, x, y, maxWidth)
  }

  // Printed straight onto the yellow hard hat, in black, as in the reference art.
  const hat = paintedTexture(512, 512, (ctx, image) => drawMark(ctx, image, 256, 256, 470, ink))

  // Hi-vis vest: yellow, two reflective bands, black binding round the V-neck and hem, a zip down the
  // front, and the mark over the SENTRAVA wordmark on the left chest (the viewer's right).
  const vest = paintedTexture(VEST_TEX.width, VEST_TEX.height, (ctx, image) => {
    const { width, height, neckHalf, neckDepth } = VEST_TEX
    const cx = width / 2
    ctx.fillStyle = '#FFD21C'
    ctx.fillRect(0, 0, width, height)
    const band = (y: number, size: number) => {
      const shine = ctx.createLinearGradient(0, y, 0, y + size)
      shine.addColorStop(0, '#AEB8C3')
      shine.addColorStop(0.2, '#E9EEF3')
      shine.addColorStop(0.5, '#FFFFFF')
      shine.addColorStop(0.8, '#E3E8EE')
      shine.addColorStop(1, '#A3ADB9')
      ctx.fillStyle = shine
      ctx.fillRect(0, y, width, size)
    }
    band(200, 32)
    band(248, 14)
    ctx.fillStyle = '#121419'
    ctx.fillRect(0, 0, width, 10)
    ctx.fillRect(0, height - 18, width, 18)
    // Binding along the V: half of this stroke is cut away with the neck opening.
    ctx.strokeStyle = '#121419'
    ctx.lineWidth = 22
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - neckHalf, -6)
    ctx.lineTo(cx, neckDepth)
    ctx.lineTo(cx + neckHalf, -6)
    ctx.stroke()
    // Zip with its teeth and pull.
    ctx.fillStyle = '#1B1E24'
    ctx.fillRect(cx - 4, neckDepth - 6, 8, height - neckDepth)
    ctx.fillStyle = '#8D97A3'
    for (let y = neckDepth + 8; y < height - 22; y += 9) ctx.fillRect(cx - 2, y, 4, 4)
    ctx.fillStyle = '#2A2E36'
    ctx.beginPath()
    ctx.roundRect(cx - 7, neckDepth + 2, 14, 24, 5)
    ctx.fill()
    drawMark(ctx, image, cx + 104, 88, 86, ink)
    wordmark(ctx, 'SENTRAVA', cx + 104, 148, 26, ink, 150)
  })

  // The V-neck opening, as an alpha cut-out in the vest's texture space.
  const vestCut = paintedTexture(VEST_TEX.width, VEST_TEX.height, (ctx) => {
    const { width, height, neckHalf, neckDepth } = VEST_TEX
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = '#000000'
    ctx.beginPath()
    ctx.moveTo(width / 2 - neckHalf, -6)
    ctx.lineTo(width / 2, neckDepth)
    ctx.lineTo(width / 2 + neckHalf, -6)
    ctx.closePath()
    ctx.fill()
  }, { withMark: false, color: false })

  // Tablet screen: the full-colour mark with a white wordmark.
  const tablet = paintedTexture(384, 480, (ctx, image) => {
    const glow = ctx.createRadialGradient(192, 190, 10, 192, 190, 220)
    glow.addColorStop(0, 'rgba(255, 194, 31, 0.16)')
    glow.addColorStop(1, 'rgba(255, 194, 31, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 384, 480)
    drawMark(ctx, image, 192, 178, 240, image ? null : yellow)
    wordmark(ctx, 'SENTRAVA', 192, 362, 54, '#FFFFFF', 330)
    wordmark(ctx, 'SAFETY  ·  LIVE', 192, 420, 24, 'rgba(255, 216, 130, 0.78)', 300)
  })

  // The wordmark round the front of the display platform, glowing yellow.
  const platform = paintedTexture(1024, 104, (ctx) => {
    ctx.shadowColor = 'rgba(255, 174, 18, 0.95)'
    ctx.shadowBlur = 12
    wordmark(ctx, 'S E N T R A V A', 512, 54, 70, yellow, 900)
  }, { withMark: false })

  return { hat, vest, vestCut, tablet, platform }
}

/** Rounded-rectangle alpha mask, in UV space, that shapes the visor on its curved patch. */
function makeVisorMask() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.roundRect(6, 6, 244, 244, 84)
    ctx.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.NoColorSpace
  return texture
}

/** Soft glass highlights for the visor, clipped to the visor outline. */
function makeSheenTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(10, 10, 236, 236, 80)
    ctx.clip()
    // A broad soft gleam across the upper left, like the studio light in the reference art.
    const gleam = ctx.createRadialGradient(78, 58, 4, 78, 58, 120)
    gleam.addColorStop(0, 'rgba(255, 255, 255, 0.34)')
    gleam.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)')
    gleam.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = gleam
    ctx.fillRect(0, 0, 256, 256)
    ctx.translate(128, 128)
    ctx.rotate(-0.62)
    const band = ctx.createLinearGradient(-70, 0, -20, 0)
    band.addColorStop(0, 'rgba(255,255,255,0)')
    band.addColorStop(0.5, 'rgba(255,255,255,0.16)')
    band.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = band
    ctx.fillRect(-70, -230, 50, 460)
    ctx.restore()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * Push a unit sphere (or a patch of one) out onto a superellipsoid |x/a|^p + |y/b|^p + |z/c|^p = 1 with
 * exact normals. With p ≈ 3 this is a soft rounded cube: the reference art's head shape.
 */
function superellipsoid(geometry: THREE.BufferGeometry, a: number, b: number, c: number, p: number) {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const normal = geometry.getAttribute('normal') as THREE.BufferAttribute
  const point = new THREE.Vector3()
  const direction = new THREE.Vector3()
  for (let index = 0; index < position.count; index += 1) {
    direction.fromBufferAttribute(position, index).normalize()
    const reach = (Math.abs(direction.x / a) ** p + Math.abs(direction.y / b) ** p + Math.abs(direction.z / c) ** p) ** (-1 / p)
    point.copy(direction).multiplyScalar(reach)
    position.setXYZ(index, point.x, point.y, point.z)
    direction.set(
      (Math.sign(point.x) * Math.abs(point.x / a) ** (p - 1)) / a,
      (Math.sign(point.y) * Math.abs(point.y / b) ** (p - 1)) / b,
      (Math.sign(point.z) * Math.abs(point.z / c) ** (p - 1)) / c,
    ).normalize()
    normal.setXYZ(index, direction.x, direction.y, direction.z)
  }
  position.needsUpdate = true
  normal.needsUpdate = true
  geometry.computeBoundingSphere()
  return geometry
}

interface FingerRig {
  group: THREE.Group
  isIndex: boolean
}

interface ArmRig {
  shoulder: THREE.Group
  elbow: THREE.Group
  wrist: THREE.Group
  fingers: FingerRig[]
  thumb: THREE.Group
  side: -1 | 1
}

interface LegRig {
  hip: THREE.Group
  knee: THREE.Group
  foot: THREE.Group
}

const HEAD = { a: 0.5, b: 0.43, c: 0.44, p: 3.2 }
/** Height of the head's centre. Biggie stands with his soles at y = 0 and is about 2.3 units tall. */
const HEAD_Y = 1.62

/**
 * Biggie, built to the proportions of the SENTRAVA reference art: a chibi safety robot whose head and hard
 * hat make up nearly half his height. A glossy yellow hard hat printed with the black SENTRAVA mark sits
 * low over a rounded pearl-white head wrapped by a big black glass visor (blue neon eyes and a pink smile
 * are drawn live behind it), between large black-and-yellow headphones with glowing rings. Below: a black
 * collar and undersuit, a hi-vis V-neck vest with black binding, reflective bands, a zip and the SENTRAVA
 * chest print, a yellow cape, black sleeves, white gauntlets and big white gloves, a black SENTRAVA
 * tablet, short white armoured legs with glowing trim, chunky white safety boots on black soles, and a
 * black display platform ringed in yellow light.
 */
function buildProceduralBiggie(faceInterval: number, palette: BiggiePalette) {
  const robot = new THREE.Group()
  const logos = makeLogos()

  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const item = new THREE.Mesh(geometry, material)
    item.position.set(x, y, z)
    return item
  }
  const flatRing = (radius: number, tube: number, material: THREE.Material, y: number, radialSegments = 12) => {
    const ring = mesh(new THREE.TorusGeometry(radius, tube, radialSegments, 64), material, 0, y, 0)
    ring.rotation.x = Math.PI / 2
    return ring
  }
  /** A body of revolution from a (radius, height) profile, resampled evenly so textures are not stretched. */
  const lathe = (profile: [number, number][], material: THREE.Material, samples = 30) => {
    const curve = new THREE.SplineCurve(profile.map(([radius, height]) => new THREE.Vector2(radius, height)))
    // Starting the sweep at the back puts the texture's centre (u = 0.5) on the front.
    return mesh(new THREE.LatheGeometry(curve.getSpacedPoints(samples), 80, Math.PI, Math.PI * 2), material)
  }

  // Glossy "toy" plastics: a clear coat over every painted shell so the studio light rolls across them.
  const gloss = (color: number, roughness = 0.3, clearcoat = 0.7, metalness = 0.04) =>
    new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat, clearcoatRoughness: 0.16 })
  const suit = gloss(palette.suit, 0.3, 0.8)
  const shell = gloss(palette.shell, 0.24, 0.9)
  const glove = gloss(palette.shell, 0.3, 0.65)
  const sleeve = gloss(palette.sleeve, 0.32, 0.8, 0.12)
  const jointMat = gloss(palette.joint, 0.36, 0.6, 0.2)
  const gold = gloss(palette.gold, 0.28, 0.8)
  const hatMat = gloss(palette.gold, 0.2, 1)
  const vestPlain = gloss(palette.vest, 0.46, 0.25)
  const vestMat = new THREE.MeshPhysicalMaterial({
    map: logos.vest, alphaMap: logos.vestCut, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide,
    roughness: 0.46, metalness: 0.02, clearcoat: 0.25, clearcoatRoughness: 0.35,
  })
  const boot = gloss(palette.boot, 0.3, 0.75)
  const black = new THREE.MeshStandardMaterial({ color: palette.black, roughness: 0.34, metalness: 0.3 })
  const tabletRimMat = gloss(0x2a2e36, 0.3, 0.8, 0.25)
  const glowMat = new THREE.MeshStandardMaterial({ color: palette.ledLight, emissive: palette.led, emissiveIntensity: 1.6, roughness: 0.3, toneMapped: false })
  const trimGlow = new THREE.MeshStandardMaterial({ color: palette.ledLight, emissive: palette.led, emissiveIntensity: 1.15, roughness: 0.3, toneMapped: false })
  const platformGlow = new THREE.MeshStandardMaterial({ color: palette.ledLight, emissive: palette.led, emissiveIntensity: 1.2, roughness: 0.3, toneMapped: false })
  const capeMat = new THREE.MeshPhysicalMaterial({ color: palette.cape, roughness: 0.46, metalness: 0.04, clearcoat: 0.35, clearcoatRoughness: 0.4, side: THREE.DoubleSide })
  const capeLining = new THREE.MeshStandardMaterial({ color: palette.capeLining, roughness: 0.52, metalness: 0.04, side: THREE.DoubleSide })
  const baseMat = new THREE.MeshPhysicalMaterial({ color: 0x0d0f13, roughness: 0.3, metalness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 })

  // ---------- Body: black undersuit (seen at the V-neck), white hips, black collar ----------
  robot.add(lathe([[0.001, 0.6], [0.2, 0.62], [0.28, 0.68], [0.305, 0.78], [0.312, 0.9], [0.302, 1.0], [0.278, 1.08], [0.228, 1.15], [0.17, 1.2], [0.001, 1.23]], sleeve))
  robot.add(mesh(new RoundedBoxGeometry(0.44, 0.18, 0.34, 6, 0.085), suit, 0, 0.635, 0))
  robot.add(mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.1, 32), jointMat, 0, 1.2, 0))
  robot.add(flatRing(0.172, 0.034, jointMat, 1.205, 14))

  // ---------- Hi-vis vest with its print, and yellow straps over the shoulders ----------
  robot.add(lathe([[0.346, 0.662], [0.352, 0.7], [0.35, 0.8], [0.34, 0.92], [0.324, 1.02], [0.297, 1.09], [0.256, 1.145], [0.205, 1.188]], vestMat))
  for (const side of [-1, 1] as const) {
    const strap = mesh(new THREE.SphereGeometry(0.125, 28, 20), vestPlain, side * 0.335, 1.115, 0)
    strap.scale.set(1.1, 0.6, 1.05)
    robot.add(strap)
  }

  const capeShape = new THREE.Shape()
  capeShape.moveTo(-0.22, 0)
  capeShape.quadraticCurveTo(0.04, 0.045, 0.2, 0)
  capeShape.quadraticCurveTo(0.44, -0.33, 0.53, -0.72)
  capeShape.quadraticCurveTo(0.37, -0.86, 0.18, -0.77)
  capeShape.quadraticCurveTo(-0.05, -0.7, -0.22, -0.52)
  capeShape.quadraticCurveTo(-0.29, -0.28, -0.22, 0)
  const cape = new THREE.Group()
  cape.position.set(0.02, 1.16, -0.3)
  const capeGeo = new THREE.ExtrudeGeometry(capeShape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 18 })
  cape.add(mesh(capeGeo, capeMat))
  const capeInnerGeo = new THREE.ExtrudeGeometry(capeShape, { depth: 0.012, bevelEnabled: false, curveSegments: 18 })
  const capeInner = mesh(capeInnerGeo, capeLining, 0.016, -0.02, 0.036)
  capeInner.scale.set(0.9, 0.93, 1)
  cape.add(capeInner)
  const collarRoll = mesh(new THREE.CapsuleGeometry(0.05, 0.38, 6, 14), capeMat, 0.0, -0.02, 0.03)
  collarRoll.rotation.z = Math.PI / 2
  cape.add(collarRoll)
  robot.add(cape)

  // ---------- Arms: black sleeves, white gauntlets with a glowing cuff, big white gloves ----------
  const fingerLayout: { x: number; length: number; radius: number }[] = [
    { x: -0.066, length: 0.056, radius: 0.031 },
    { x: -0.022, length: 0.062, radius: 0.032 },
    { x: 0.022, length: 0.059, radius: 0.0315 },
    { x: 0.064, length: 0.048, radius: 0.029 },
  ]

  function makeArm(side: -1 | 1): ArmRig {
    const shoulder = new THREE.Group()
    shoulder.position.set(side * 0.4, 1.06, 0)
    shoulder.add(mesh(new THREE.SphereGeometry(0.102, 24, 18), jointMat))
    shoulder.add(mesh(new THREE.CapsuleGeometry(0.094, 0.07, 8, 22), sleeve, 0, -0.1, 0))

    const elbow = new THREE.Group()
    elbow.position.set(0, -0.19, 0)
    shoulder.add(elbow)
    elbow.add(mesh(new THREE.SphereGeometry(0.09, 22, 16), jointMat))
    elbow.add(mesh(new THREE.CapsuleGeometry(0.1, 0.06, 8, 22), suit, 0, -0.098, 0))
    const cuffGlow = mesh(new THREE.TorusGeometry(0.1, 0.012, 10, 36), trimGlow, 0, -0.162, 0)
    cuffGlow.rotation.x = Math.PI / 2
    elbow.add(cuffGlow)

    const wrist = new THREE.Group()
    wrist.position.set(0, -0.212, 0.004)
    elbow.add(wrist)
    const palm = mesh(new THREE.SphereGeometry(0.112, 24, 18), glove, 0, -0.032, 0)
    palm.scale.set(1, 0.95, 0.84)
    wrist.add(palm)

    const fingers: FingerRig[] = fingerLayout.map((spec, index) => {
      const isIndex = index === 0
      const group = new THREE.Group()
      const x = spec.x * side
      group.position.set(x, -0.106, 0.014)
      group.rotation.z = x * 2.2
      group.add(mesh(new THREE.SphereGeometry(spec.radius + 0.003, 12, 10), glove))
      group.add(mesh(new THREE.CapsuleGeometry(spec.radius, spec.length, 5, 14), glove, 0, -(spec.length / 2 + 0.028), 0))
      wrist.add(group)
      return { group, isIndex }
    })

    const thumb = new THREE.Group()
    thumb.position.set(-side * 0.09, -0.036, 0.04)
    thumb.add(mesh(new THREE.CapsuleGeometry(0.036, 0.046, 5, 14), glove, 0, -0.04, 0.012))
    wrist.add(thumb)

    return { shoulder, elbow, wrist, fingers, thumb, side }
  }

  const rightArm = makeArm(-1)
  const leftArm = makeArm(1)
  robot.add(rightArm.shoulder, leftArm.shoulder)

  // SENTRAVA tablet carried in the right hand (viewer's left); positioned by FK every frame.
  const tablet = new THREE.Group()
  tablet.add(mesh(new RoundedBoxGeometry(0.3, 0.39, 0.022, 7, 0.036), tabletRimMat))
  tablet.add(mesh(new RoundedBoxGeometry(0.278, 0.368, 0.036, 7, 0.03), black, 0, 0, 0.006))
  const tabletLogoMat = new THREE.MeshBasicMaterial({ map: logos.tablet, transparent: true, toneMapped: false, depthWrite: false })
  tablet.add(mesh(new THREE.PlaneGeometry(0.236, 0.295), tabletLogoMat, 0, 0.004, 0.0255))
  const tabletLedMat = new THREE.MeshStandardMaterial({ color: palette.ledLight, emissive: palette.led, emissiveIntensity: 1.6, roughness: 0.3, toneMapped: false })
  tablet.add(mesh(new THREE.SphereGeometry(0.012, 12, 10), tabletLedMat, 0.104, 0.157, 0.025))
  robot.add(tablet)

  // ---------- Legs: short white armour, black knees, glowing trim, big boots ----------
  function makeLeg(side: -1 | 1): LegRig {
    const hip = new THREE.Group()
    hip.position.set(side * 0.16, 0.6, 0)
    hip.add(mesh(new THREE.SphereGeometry(0.115, 22, 16), jointMat, 0, 0.005, 0))
    hip.add(mesh(new THREE.CapsuleGeometry(0.112, 0.06, 8, 22), suit, 0, -0.1, 0))

    const knee = new THREE.Group()
    knee.position.set(0, -0.19, 0.012)
    hip.add(knee)
    knee.add(mesh(new THREE.SphereGeometry(0.098, 20, 14), jointMat, 0, 0, 0.008))
    knee.add(mesh(new RoundedBoxGeometry(0.17, 0.125, 0.155, 5, 0.05), jointMat, 0, -0.004, 0.018))
    knee.add(mesh(new RoundedBoxGeometry(0.136, 0.084, 0.05, 5, 0.024), suit, 0, 0.002, 0.108))
    knee.add(mesh(new RoundedBoxGeometry(0.094, 0.015, 0.012, 3, 0.006), trimGlow, 0, -0.014, 0.134))
    // Shin armour flaring down into the boot, with a glowing seam down the front.
    knee.add(mesh(new THREE.CylinderGeometry(0.1, 0.124, 0.17, 30), suit, 0, -0.115, 0))
    const seam = mesh(new RoundedBoxGeometry(0.016, 0.1, 0.012, 3, 0.006), trimGlow, 0, -0.112, 0.118)
    seam.rotation.x = -0.13
    knee.add(seam)

    const foot = new THREE.Group()
    foot.position.set(0, -0.2, 0)
    knee.add(foot)
    // Boot collar: a black band and a ring of light where the shin meets the boot.
    foot.add(mesh(new THREE.CylinderGeometry(0.134, 0.138, 0.05, 32), jointMat, 0, 0.04, 0))
    const collarGlow = mesh(new THREE.TorusGeometry(0.136, 0.009, 8, 40), trimGlow, 0, 0.066, 0)
    collarGlow.rotation.x = Math.PI / 2
    foot.add(collarGlow)
    // Chunky white boot: upper, rounded toe cap, glowing toe strip, black heel, black sole edged in light.
    foot.add(mesh(new RoundedBoxGeometry(0.29, 0.19, 0.4, 7, 0.085), boot, 0, -0.06, 0.055))
    foot.add(mesh(new RoundedBoxGeometry(0.284, 0.12, 0.2, 6, 0.056), boot, 0, -0.095, 0.215))
    foot.add(mesh(new RoundedBoxGeometry(0.18, 0.022, 0.02, 4, 0.01), trimGlow, 0, -0.06, 0.316))
    foot.add(mesh(new RoundedBoxGeometry(0.24, 0.1, 0.07, 5, 0.03), jointMat, 0, -0.08, -0.14))
    foot.add(mesh(new RoundedBoxGeometry(0.31, 0.06, 0.47, 5, 0.028), black, 0, -0.18, 0.065))
    foot.add(mesh(new RoundedBoxGeometry(0.314, 0.012, 0.474, 4, 0.006), trimGlow, 0, -0.147, 0.065))
    return { hip, knee, foot }
  }

  const rightLeg = makeLeg(-1)
  const leftLeg = makeLeg(1)
  robot.add(rightLeg.hip, leftLeg.hip)

  // ---------- Head: rounded white shell, wrap-around glass visor with the live face, headphones ----------
  const head = new THREE.Group()
  head.position.set(0, HEAD_Y, 0)
  robot.add(head)
  head.add(mesh(superellipsoid(new THREE.SphereGeometry(1, 72, 54), HEAD.a, HEAD.b, HEAD.c, HEAD.p), shell))

  // Curved patches of the head surface, pushed out a hair, carry the visor glass, the face and the sheen.
  const headPatch = (scale: number, phiLength: number, thetaLength: number, thetaCenter: number, material: THREE.Material) => {
    const geometry = new THREE.SphereGeometry(1, 64, 40, Math.PI / 2 - phiLength / 2, phiLength, thetaCenter - thetaLength / 2, thetaLength)
    return mesh(superellipsoid(geometry, HEAD.a * scale, HEAD.b * scale, HEAD.c * scale, HEAD.p), material)
  }
  const visorCenter = Math.PI / 2 + 0.12
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: palette.screen, roughness: 0.08, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04,
    alphaMap: makeVisorMask(), alphaTest: 0.5, alphaToCoverage: true,
  })
  head.add(headPatch(1.014, 1.8, 1.12, visorCenter, visorMat))

  // Live canvas face (biggie-face.ts): neon ring eyes and a pink smile that blink, glance and talk.
  const faceRig = makeFaceRig(faceInterval)
  const faceMat = new THREE.MeshBasicMaterial({ map: faceRig.texture, transparent: true, toneMapped: false, depthWrite: false })
  head.add(headPatch(1.022, 1.42, 1.06, visorCenter - 0.03, faceMat))

  const sheenMat = new THREE.MeshBasicMaterial({
    map: makeSheenTexture(), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  })
  head.add(headPatch(1.03, 1.8, 1.12, visorCenter, sheenMat))

  // Headphones: big black cups with glowing yellow rings and yellow caps, on black stems up into the hat.
  const earRings: THREE.Mesh[] = []
  for (const side of [-1, 1] as const) {
    const cup = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.15, 48), jointMat, side * 0.5, -0.02, -0.01)
    cup.rotation.z = Math.PI / 2
    head.add(cup)
    const bevel = mesh(new THREE.TorusGeometry(0.178, 0.018, 12, 52), black, side * 0.576, -0.02, -0.01)
    bevel.rotation.y = Math.PI / 2
    head.add(bevel)
    const ring = mesh(new THREE.TorusGeometry(0.12, 0.028, 16, 52), glowMat, side * 0.58, -0.02, -0.01)
    ring.rotation.y = Math.PI / 2
    earRings.push(ring)
    head.add(ring)
    const inner = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 40), black, side * 0.579, -0.02, -0.01)
    inner.rotation.z = Math.PI / 2
    head.add(inner)
    const cap = mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.034, 36), gold, side * 0.594, -0.02, -0.01)
    cap.rotation.z = Math.PI / 2
    head.add(cap)
    const stem = mesh(new RoundedBoxGeometry(0.08, 0.24, 0.12, 5, 0.036), jointMat, side * 0.455, 0.19, -0.03)
    stem.rotation.z = side * -0.14
    head.add(stem)
  }

  // ---------- Hard hat: big glossy yellow dome sitting low, ridges, brim with a front peak, the mark ----------
  const hat = new THREE.Group()
  hat.position.set(0, 0.2, 0.01)
  hat.rotation.x = -0.05
  head.add(hat)
  const domeScale = new THREE.Vector3(1, 0.86, 1.05)
  const dome = mesh(new THREE.SphereGeometry(0.56, 72, 36, 0, Math.PI * 2, 0, Math.PI / 2), hatMat)
  dome.scale.copy(domeScale)
  hat.add(dome)
  const brim = mesh(new THREE.CylinderGeometry(0.612, 0.618, 0.05, 72), hatMat, 0, 0.005, 0.03)
  brim.scale.z = 1.08
  hat.add(brim)
  const brimUnderside = mesh(new THREE.CylinderGeometry(0.606, 0.6, 0.02, 72), jointMat, 0, -0.024, 0.03)
  brimUnderside.scale.z = 1.08
  hat.add(brimUnderside)
  const peak = mesh(new RoundedBoxGeometry(0.7, 0.05, 0.2, 6, 0.05), hatMat, 0, 0.03, 0.62)
  peak.rotation.x = 0.14
  hat.add(peak)
  hat.add(mesh(new RoundedBoxGeometry(0.13, 0.09, 0.46, 5, 0.044), hatMat, 0, 0.47, -0.07))
  for (const side of [-1, 1] as const) {
    const sideRidge = mesh(new RoundedBoxGeometry(0.08, 0.06, 0.42, 4, 0.03), hatMat, side * 0.235, 0.42, -0.06)
    sideRidge.rotation.z = side * -0.42
    hat.add(sideRidge)
  }
  const hatLogoMat = new THREE.MeshBasicMaterial({ map: logos.hat, transparent: true, toneMapped: false, depthWrite: false })
  const hatLogo = mesh(new THREE.SphereGeometry(0.5625, 40, 24, Math.PI / 2 - 0.42, 0.84, 0.5, 0.66), hatLogoMat)
  hatLogo.scale.copy(domeScale)
  hat.add(hatLogo)

  // ---------- Display platform: black disc ringed in yellow light, with the SENTRAVA wordmark ----------
  const platform = new THREE.Group()
  platform.add(mesh(new THREE.CylinderGeometry(0.86, 0.94, 0.16, 88), baseMat, 0, -0.08, 0))
  const underGlowMat = new THREE.MeshBasicMaterial({ color: palette.led, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false })
  const underGlow = mesh(new THREE.CircleGeometry(1.02, 72), underGlowMat, 0, -0.162, 0)
  underGlow.rotation.x = -Math.PI / 2
  platform.add(underGlow)
  platform.add(mesh(new THREE.CylinderGeometry(0.8, 0.805, 0.034, 88), black, 0, -0.016, 0))
  platform.add(mesh(new THREE.CylinderGeometry(0.66, 0.68, 0.02, 88), jointMat, 0, -0.004, 0))
  platform.add(flatRing(0.82, 0.028, platformGlow, 0.006, 14))
  platform.add(flatRing(0.67, 0.01, platformGlow, 0.006, 10))
  const textStripGeo = new THREE.CylinderGeometry(0.903, 0.903, 0.11, 64, 1, true, -0.62, 1.24)
  const textStripMat = new THREE.MeshBasicMaterial({ map: logos.platform, transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })
  platform.add(mesh(textStripGeo, textStripMat, 0, -0.08, 0))

  return {
    robot,
    platform,
    head,
    faceRig,
    sheenMat,
    earRings,
    rightArm,
    leftArm,
    tablet,
    rightLeg,
    leftLeg,
    cape,
    glowMat,
    trimGlow,
    platformGlow,
    underGlowMat,
    tabletLedMat,
    logos,
    ledColor: new THREE.Color(palette.led),
    ledLightColor: new THREE.Color(palette.ledLight),
  }
}

function disposeScene(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.geometry.dispose()
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    for (const material of materials) {
      const mapped = material as THREE.Material & { map?: THREE.Texture | null; alphaMap?: THREE.Texture | null }
      mapped.map?.dispose()
      mapped.alphaMap?.dispose()
      material.dispose()
    }
  })
}

// ---------- Effects: floating symbols, dust puffs and orbiting stars ----------

type FxKind = 'heart' | 'z' | 'question' | 'bang' | 'note' | 'ha' | 'star' | 'puff' | 'vein'

const FX_KINDS: FxKind[] = ['heart', 'z', 'question', 'bang', 'note', 'ha', 'star', 'puff', 'vein']

/** Moods that keep emitting a symbol above Biggie's head, and how often (seconds). */
const FX_EMITTERS: Partial<Record<BiggieMood, { kind: FxKind; every: number }>> = {
  sleep: { kind: 'z', every: 1.15 },
  love: { kind: 'heart', every: 0.42 },
  confused: { kind: 'question', every: 1.3 },
  shrug: { kind: 'question', every: 1.7 },
  alert: { kind: 'bang', every: 0.9 },
  surprised: { kind: 'bang', every: 5 },
  dance: { kind: 'note', every: 0.42 },
  laugh: { kind: 'ha', every: 0.5 },
  angry: { kind: 'vein', every: 0.85 },
  celebrate: { kind: 'star', every: 0.6 },
}

/** Largest combined body and head turn (radians, about 46°), so Biggie's face is never side-on. */
const YAW_LIMIT = 0.8

/** Fast, acrobatic moods track their keyframes more tightly. */
const SNAPPY_MOODS = new Set<BiggieMood>([
  'flip', 'spin', 'dance', 'dangle', 'laugh', 'angry', 'celebrate', 'surprised',
  'run', 'jump', 'cheer', 'kick', 'cartwheel', 'fly', 'bounce', 'land', 'flex',
])

/** Calm stand-ins used when the person prefers reduced motion. */
const CALM_MOOD: Partial<Record<BiggieMood, BiggieMood>> = {
  flip: 'celebrate', spin: 'wave', dance: 'celebrate', dizzy: 'confused', dangle: 'surprised', walk: 'idle', laugh: 'wave',
  run: 'idle', jump: 'wave', cheer: 'wave', flex: 'salute', scan: 'think', kick: 'salute', cartwheel: 'wave', fly: 'wave',
  bounce: 'idle', stretch: 'idle', land: 'idle',
}

/** How fast the cape swings in each mood (radians per second of the flutter wave). */
const CAPE_RATES: Partial<Record<BiggieMood, number>> = {
  wave: 3.2, walk: 6.4, celebrate: 5.2, dance: 4.4, spin: 7, flip: 5, dangle: 6, laugh: 5, angry: 5.4,
  run: 11.5, fly: 13, cartwheel: 8, jump: 6, cheer: 6.2, kick: 7, flex: 3.5, bounce: 7.5, land: 6,
}

const PIVOT_Y = 0.95
const RED = new THREE.Color(0xff2d1f)
const RED_LIGHT = new THREE.Color(0xffb3a8)

function makeFxTexture(kind: FxKind) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.translate(64, 64)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const text = (value: string, color: string, glowColor: string, size: number) => {
      ctx.font = `900 ${size}px "Segoe UI", "Segoe UI Symbol", Arial, sans-serif`
      ctx.shadowColor = glowColor
      ctx.shadowBlur = 18
      ctx.fillStyle = color
      ctx.fillText(value, 0, 4)
    }
    switch (kind) {
      case 'heart':
        ctx.shadowColor = '#ff3d8b'
        ctx.shadowBlur = 20
        ctx.fillStyle = '#ff7eb6'
        ctx.beginPath()
        ctx.moveTo(0, 40)
        ctx.bezierCurveTo(-56, 6, -40, -44, 0, -18)
        ctx.bezierCurveTo(40, -44, 56, 6, 0, 40)
        ctx.fill()
        break
      case 'z':
        text('Z', '#dff4ff', '#4aa8ff', 92)
        break
      case 'question':
        text('?', '#ffe08a', '#ffaa1f', 100)
        break
      case 'bang':
        text('!', '#ffd0c8', '#ff2d1f', 104)
        break
      case 'note':
        text('♪', '#e6d8ff', '#8b5cff', 96)
        break
      case 'ha':
        text('HA', '#ffe08a', '#ff8a00', 60)
        break
      case 'star': {
        ctx.shadowColor = '#ffaa1f'
        ctx.shadowBlur = 18
        ctx.fillStyle = '#ffd45c'
        ctx.beginPath()
        for (let i = 0; i < 10; i += 1) {
          const radius = i % 2 === 0 ? 50 : 21
          const angle = -Math.PI / 2 + (i * Math.PI) / 5
          if (i === 0) ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
          else ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
        }
        ctx.closePath()
        ctx.fill()
        break
      }
      case 'puff': {
        const gradient = ctx.createRadialGradient(0, 0, 4, 0, 0, 60)
        gradient.addColorStop(0, 'rgba(255, 250, 240, 0.85)')
        gradient.addColorStop(0.5, 'rgba(236, 228, 214, 0.45)')
        gradient.addColorStop(1, 'rgba(236, 228, 214, 0)')
        ctx.fillStyle = gradient
        ctx.fillRect(-64, -64, 128, 128)
        break
      }
      case 'vein':
        ctx.strokeStyle = '#ff5a4a'
        ctx.shadowColor = '#ff2d1f'
        ctx.shadowBlur = 16
        ctx.lineWidth = 12
        ctx.lineCap = 'round'
        for (let i = 0; i < 4; i += 1) {
          ctx.save()
          ctx.rotate((i * Math.PI) / 2)
          ctx.beginPath()
          ctx.arc(24, 24, 18, Math.PI, Math.PI * 1.5)
          ctx.stroke()
          ctx.restore()
        }
        break
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

interface Particle {
  sprite: THREE.Sprite
  material: THREE.SpriteMaterial
  kind: FxKind
  life: number
  max: number
  velocity: THREE.Vector3
  spin: number
  base: number
  grow: number
}

/**
 * Real-time Three.js Biggie companion. Renders the live procedural robot by default, built to match the
 * supplied reference art (yellow hard hat with S badge, black visor, LED face, glowing headphones and mic,
 * SENTRAVA vest, cape, articulated arms/hands, SENTRAVA tablet, boots and glowing display platform).
 * Moods drive full-body animation — walking, running, flying, cartwheels, kicks, dancing, backflips and more —
 * while the visor shows 19 blending expressions and symbols float above the head. If `modelUrl` points at a GLB/GLTF,
 * that model is loaded and its clips are mapped by mood name, falling back to `idle`.
 * Colours come from the shared style picker (navy & gold by default; see biggie-style.ts).
 */
export function Biggie3D({
  size = 96, width, height, className, mood: moodProp, expression, view = 'full', heading = 0, travel = 0, lookAtPointer = 'host',
  modelUrl = null, paused = false, onModelStatus, onReady, focusPoint = null, label,
}: Biggie3DProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const storeMood = useBiggieMood()
  const mood = moodProp ?? storeMood
  const liveRef = useRef({ mood, expression, heading, travel, paused, lookAtPointer, focusPoint })
  const onStatusRef = useRef(onModelStatus)
  const onReadyRef = useRef(onReady)
  useEffect(() => {
    liveRef.current = { mood, expression, heading, travel, paused, lookAtPointer, focusPoint }
  }, [mood, expression, heading, travel, paused, lookAtPointer, focusPoint])
  useEffect(() => { onStatusRef.current = onModelStatus }, [onModelStatus])
  useEffect(() => { onReadyRef.current = onReady }, [onReady])
  const [webglFailed, setWebglFailed] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ))

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const host = hostRef.current
    if (!canvas || !host) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    } catch {
      queueMicrotask(() => {
        setWebglFailed(true)
        onStatusRef.current?.('fallback')
      })
      return
    }

    const bust = view === 'bust'
    const stage = view === 'stage'
    let disposed = false
    let raf = 0
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, bust ? 1.5 : 2))
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 1.0

    const scene = new THREE.Scene()

    // Image-based lighting from a procedural studio room, so the glossy hard hat and visor pick up real
    // reflections. Skipped for tiny bust slots where it would not be visible.
    let envTarget: THREE.WebGLRenderTarget | null = null
    if (!bust) {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer)
        const envScene = new RoomEnvironment()
        envTarget = pmrem.fromScene(envScene, 0.04)
        scene.environment = envTarget.texture
        scene.environmentIntensity = 0.55
        envScene.dispose()
        pmrem.dispose()
      } catch {
        envTarget = null
      }
    }

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40)
    if (bust) {
      // Head and hard hat.
      camera.position.set(0, HEAD_Y + 0.1, 3.1)
      camera.lookAt(0, HEAD_Y + 0.09, 0)
    } else if (stage) {
      // Whole figure, boots near the bottom edge and a little room above the hat.
      camera.position.set(0, 1.2, 5.05)
      camera.lookAt(0, 1.2, 0)
    } else {
      // Whole robot on its display platform, seen from slightly above.
      camera.position.set(0, 1.5, 6.05)
      camera.lookAt(0, 0.95, 0)
    }

    const hemi = new THREE.HemisphereLight(0xffffff, 0xb9c6e2, 1.05)
    const key = new THREE.DirectionalLight(0xfffaf2, 2.7)
    key.position.set(2.4, 4.2, 3.8)
    const fill = new THREE.DirectionalLight(0xdbe6ff, 0.95)
    fill.position.set(-3.2, 1.8, 2.6)
    const rim = new THREE.DirectionalLight(0x9cc8ff, 2.4)
    rim.position.set(-2.2, 3.2, -3.2)
    const rimWarm = new THREE.DirectionalLight(0xffd2a8, 1.5)
    rimWarm.position.set(2.8, 2.4, -2.8)
    const ambient = new THREE.AmbientLight(0xffffff, 0.2)
    scene.add(hemi, key, fill, rim, rimWarm, ambient)

    const parts = buildProceduralBiggie(bust ? 0.08 : 0.042, BIGGIE_PALETTE)
    const robot = parts.robot
    const platform = parts.platform
    // root: stance, walking heading and squash; stunt: flips and cartwheels around the hips.
    const root = new THREE.Group()
    root.rotation.order = 'YXZ'
    const stunt = new THREE.Group()
    stunt.position.y = PIVOT_Y
    robot.position.y = -PIVOT_Y
    stunt.add(robot)
    root.add(stunt)
    scene.add(root, platform)
    platform.visible = !stage

    const shadowTexture = makeShadowTexture()
    const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.42 })
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), shadowMaterial)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.01
    scene.add(shadow)

    // Thinking dots orbit above the hard hat.
    const orbit = new THREE.Group()
    const orbitColors = [0x8db9f0, 0xf5b69e, 0xf3c54d]
    for (let index = 0; index < 3; index += 1) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), new THREE.MeshBasicMaterial({ color: orbitColors[index], toneMapped: false }))
      const angle = (index / 3) * Math.PI * 2
      dot.position.set(Math.cos(angle) * 0.38, 0, Math.sin(angle) * 0.38)
      orbit.add(dot)
    }
    orbit.visible = false
    scene.add(orbit)

    const fxTextures = new Map<FxKind, THREE.CanvasTexture>(FX_KINDS.map((kind) => [kind, makeFxTexture(kind)]))
    const fxMaterials: THREE.SpriteMaterial[] = []
    const makeSpriteMaterial = (kind: FxKind) => {
      const material = new THREE.SpriteMaterial({ map: fxTextures.get(kind) ?? null, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 })
      fxMaterials.push(material)
      return material
    }

    // Dizzy stars circle the head.
    const dizzyStars = new THREE.Group()
    for (let index = 0; index < 3; index += 1) {
      const material = makeSpriteMaterial('star')
      material.opacity = 1
      const sprite = new THREE.Sprite(material)
      sprite.scale.setScalar(0.2)
      dizzyStars.add(sprite)
    }
    dizzyStars.visible = false
    scene.add(dizzyStars)

    const particles: Particle[] = []
    const fxGroup = new THREE.Group()
    for (let index = 0; index < 22; index += 1) {
      const material = makeSpriteMaterial('puff')
      const sprite = new THREE.Sprite(material)
      sprite.visible = false
      fxGroup.add(sprite)
      particles.push({ sprite, material, kind: 'puff', life: 0, max: 1, velocity: new THREE.Vector3(), spin: 0, base: 0.2, grow: 0 })
    }
    scene.add(fxGroup)

    const emit = (kind: FxKind, position: THREE.Vector3, velocity: THREE.Vector3, life: number, base: number, grow: number, spin = 0) => {
      const particle = particles.find((item) => item.life <= 0) ?? particles.reduce((oldest, item) => (item.life < oldest.life ? item : oldest))
      particle.kind = kind
      particle.material.map = fxTextures.get(kind) ?? null
      particle.material.rotation = (Math.random() - 0.5) * 0.4
      particle.sprite.position.copy(position)
      particle.velocity.copy(velocity)
      particle.life = life
      particle.max = life
      particle.base = base
      particle.grow = grow
      particle.spin = spin
      particle.sprite.visible = true
      particle.sprite.scale.setScalar(base)
    }

    const confetti = new THREE.Group()
    const confettiColors = [0x8db9f0, 0xf5b69e, 0xe9e8f8, 0xf3c54d, 0x9edcff]
    const confettiPieces: { piece: THREE.Mesh; speed: number; spin: THREE.Vector3 }[] = []
    for (let index = 0; index < 22; index += 1) {
      const pieceMaterial = new THREE.MeshBasicMaterial({
        color: confettiColors[index % confettiColors.length], transparent: true, opacity: 0.92, side: THREE.DoubleSide, toneMapped: false,
      })
      const piece = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.036), pieceMaterial)
      confetti.add(piece)
      confettiPieces.push({
        piece,
        speed: 0.5 + Math.random() * 0.6,
        spin: new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6),
      })
    }
    confetti.visible = false
    scene.add(confetti)
    const confettiTop = stage ? 3.1 : 2.45
    const resetConfetti = () => {
      for (const item of confettiPieces) {
        item.piece.position.set((Math.random() - 0.5) * 2.7, confettiTop + Math.random() * 0.8, (Math.random() - 0.5) * 1.5)
        item.piece.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
      }
    }
    resetConfetti()

    const pose: Pose = { ...BASE_POSE }
    const upperDir = new THREE.Vector3()
    const foreDir = new THREE.Vector3()
    const foreLocal = new THREE.Vector3()
    const legDir = new THREE.Vector3()
    const shoulderQuat = new THREE.Quaternion()
    const inverseQuat = new THREE.Quaternion()
    const tabletAnchor = new THREE.Vector3()
    const headWorld = new THREE.Vector3()
    const scratch = new THREE.Vector3()
    const scratchVelocity = new THREE.Vector3()
    let headingNow = 0
    // Turning to look at a point of interest (a tap, a section being discussed) eases in and out.
    let focusAmount = 0
    const focusAim = { x: 0, y: 0 }

    const poseArm = (arm: ArmRig, upper: [number, number, number], fore: [number, number, number]) => {
      upperDir.set(...upper).normalize()
      shoulderQuat.setFromUnitVectors(DOWN, upperDir)
      arm.shoulder.quaternion.copy(shoulderQuat)
      foreDir.set(...fore).normalize()
      inverseQuat.copy(shoulderQuat).invert()
      foreLocal.copy(foreDir).applyQuaternion(inverseQuat).normalize()
      arm.elbow.quaternion.setFromUnitVectors(DOWN, foreLocal)
    }

    const applyPose = (
      pointerX: number, pointerY: number, gain: number, time: number, activeMood: BiggieMood, since: number, blinkAmount: number, forceFace = false,
    ) => {
      // Root: stance and squash about the feet, walking heading and a pointer-follow turn; stunts about the hips.
      root.position.set(pose.rootX, pose.rootY, 0)
      const follow = 1 - focusAmount
      const focusX = focusAim.x * focusAmount
      const focusY = focusAim.y * focusAmount
      // Turning to look at something: body and head share the turn, which stops short of a side view so his
      // face stays visible.
      let bodyYaw = pose.rootRotY + pointerX * 0.13 * gain * follow + focusX * 0.5
      let headYaw = pose.headRotY + pointerX * 0.1 * gain * follow + focusX * 0.34
      const turn = Math.abs(bodyYaw + headYaw)
      if (turn > YAW_LIMIT) {
        bodyYaw *= YAW_LIMIT / turn
        headYaw *= YAW_LIMIT / turn
      }
      root.rotation.set(pose.rootLean, bodyYaw + pose.spinY + headingNow, pose.rootRotZ)
      root.scale.set(1 - pose.squash * 0.52, 1 + pose.squash, 1 - pose.squash * 0.52)
      stunt.rotation.set(pose.stuntX, 0, pose.stuntZ)

      // Positive X rotation nods the face down, so a pointer above Biggie tips the head back.
      parts.head.rotation.set(
        pose.headRotX - pointerY * 0.05 * gain * follow - focusY * 0.24,
        headYaw,
        pose.headRotZ,
      )

      poseArm(parts.rightArm, [pose.rightUpperX, pose.rightUpperY, pose.rightUpperZ], [pose.rightForeX, pose.rightForeY, pose.rightForeZ])
      parts.rightArm.wrist.rotation.set(pose.rightWristX, 0, pose.rightWristZ)
      for (const finger of parts.rightArm.fingers) {
        const curl = finger.isIndex ? pose.rightCurl * (1 - pose.rightPoint * 0.92) : pose.rightCurl
        finger.group.rotation.x = -curl * 1.18
      }
      parts.rightArm.thumb.rotation.x = -0.2 - pose.rightCurl * (1 - pose.rightPoint * 0.5) * 0.58

      poseArm(parts.leftArm, [pose.leftUpperX, pose.leftUpperY, pose.leftUpperZ], [pose.leftForeX, pose.leftForeY, pose.leftForeZ])
      parts.leftArm.wrist.rotation.set(pose.leftWristX, 0, pose.leftWristZ)
      for (const finger of parts.leftArm.fingers) {
        // Pointing keeps the index finger extended while the other fingers curl.
        const curl = finger.isIndex ? pose.leftCurl * (1 - pose.leftPoint * 0.92) : pose.leftCurl
        finger.group.rotation.x = -curl * 1.22
      }
      parts.leftArm.thumb.rotation.x = -0.18 - pose.leftCurl * (1 - pose.leftPoint * 0.5) * 0.55

      legDir.set(pose.rightLegX, pose.rightLegY, pose.rightLegZ).normalize()
      parts.rightLeg.hip.quaternion.setFromUnitVectors(DOWN, legDir)
      parts.rightLeg.knee.rotation.x = pose.rightKnee
      parts.rightLeg.foot.rotation.x = pose.rightFoot
      legDir.set(pose.leftLegX, pose.leftLegY, pose.leftLegZ).normalize()
      parts.leftLeg.hip.quaternion.setFromUnitVectors(DOWN, legDir)
      parts.leftLeg.knee.rotation.x = pose.leftKnee
      parts.leftLeg.foot.rotation.x = pose.leftFoot

      // Tablet rides with the right palm, or is stowed when both hands are busy.
      root.updateMatrixWorld(true)
      const tabletScale = THREE.MathUtils.clamp(pose.tabletShow, 0, 1)
      parts.tablet.visible = tabletScale > 0.04
      if (parts.tablet.visible) {
        tabletAnchor.set(0, -0.15, 0.124).applyMatrix4(parts.rightArm.wrist.matrixWorld)
        robot.worldToLocal(tabletAnchor)
        parts.tablet.position.copy(tabletAnchor)
        parts.tablet.rotation.set(-0.12 + pose.tabletTilt * 0.55, 0.07 + pointerX * 0.05, 0.03 + pose.rightWristZ + Math.sin(time * 1.3) * 0.015)
        parts.tablet.scale.setScalar(tabletScale)
      }

      // Glow systems; `heat` shifts every warm light from amber to warning red.
      const heat = THREE.MathUtils.clamp(pose.heat, 0, 1)
      parts.glowMat.emissive.copy(parts.ledColor).lerp(RED, heat)
      parts.glowMat.color.copy(parts.ledLightColor).lerp(RED_LIGHT, heat)
      parts.glowMat.emissiveIntensity = 1.1 + pose.earGlow * 2.1
      parts.trimGlow.emissiveIntensity = 0.95 + pose.earGlow * 0.4 + Math.sin(time * 2.3) * 0.12
      parts.tabletLedMat.emissiveIntensity = 1.15 + Math.sin(time * 3.3) * 0.45 + pose.earGlow * 0.55
      parts.platformGlow.emissiveIntensity = 0.95 + pose.earGlow * 0.45 + Math.sin(time * 2.1) * 0.15
      parts.underGlowMat.opacity = 0.16 + pose.earGlow * 0.1 + Math.sin(time * 2.1) * 0.03
      parts.earRings.forEach((ring, index) => {
        ring.scale.setScalar(1 + pose.earGlow * 0.04 + Math.sin(time * (3.2 + index * 0.7) + index * 1.7) * 0.03)
      })
      parts.sheenMat.opacity = 0.42 + Math.sin(time * 0.85) * 0.12

      // Cape secondary motion bursts with movement and settles at idle.
      const capeRate = CAPE_RATES[activeMood]
      const capeDrive = capeRate ? Math.sin(time * capeRate) : activeMood === 'listen' ? Math.sin(time * 1.6) * 0.4 : 0
      const bounce = Math.sin(time * 1.9) * 0.05 + (activeMood === 'walk' || activeMood === 'run' ? Math.sin(time * 6.4) * 0.055 : 0)
      const flare = activeMood === 'run' || activeMood === 'fly' ? 0.6
        : activeMood === 'spin' || activeMood === 'flip' || activeMood === 'dangle' || activeMood === 'cartwheel' || activeMood === 'jump' ? 0.35 : 0
      parts.cape.rotation.set(0.2 + bounce + flare + pose.earGlow * 0.02, 0.16 + capeDrive * 0.075, -0.03 + Math.sin(time * 1.4) * 0.035 + capeDrive * 0.06)
      parts.cape.position.x = 0.02 + Math.sin(time * 1.7) * 0.006 + capeDrive * 0.012

      // Soft contact shadow shrinks and fades as Biggie leaves the ground.
      const jumpFactor = THREE.MathUtils.clamp(pose.rootY * 3.2, 0, 0.85)
      shadow.scale.setScalar(1 - jumpFactor * 0.28)
      shadow.position.x = pose.rootX
      shadowMaterial.opacity = 0.42 - jumpFactor * 0.24

      const live = liveRef.current
      parts.faceRig.draw(
        {
          expression: live.expression ?? expressionForMood(activeMood, since),
          talking: activeMood === 'talk',
          time,
          blink: activeMood === 'blink' ? 0 : blinkAmount,
          lookX: THREE.MathUtils.clamp(pose.eyeLookX + pointerX * 0.35 * gain * follow + focusX * 0.95, -1, 1),
          lookY: THREE.MathUtils.clamp(pose.eyeLookY - pointerY * 0.3 * gain * follow - focusY * 0.85, -1, 1),
        },
        forceFace,
      )
    }
    applyPose(0, 0, 1, 0, liveRef.current.mood, 0, 1, true)

    // Pointer tracking: over the element, or anywhere on the page for the roaming companion.
    const pointer = { x: 0, y: 0, active: false }
    const trackHost = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      pointer.x = THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1)
      pointer.y = THREE.MathUtils.clamp(-(((event.clientY - rect.top) / rect.height) * 2 - 1), -1, 1)
      pointer.active = true
    }
    const trackWindow = (event: PointerEvent) => {
      if (liveRef.current.lookAtPointer !== 'window') return
      const rect = host.getBoundingClientRect()
      const centerX = rect.left + rect.width / 2
      const centerY = rect.top + rect.height * 0.3
      pointer.x = THREE.MathUtils.clamp((event.clientX - centerX) / Math.max(260, rect.width * 2.2), -1, 1)
      pointer.y = THREE.MathUtils.clamp(-(event.clientY - centerY) / Math.max(220, rect.height * 1.6), -1, 1)
      pointer.active = true
    }
    const releasePointer = () => {
      pointer.active = false
      pointer.x = 0
      pointer.y = 0
    }
    host.addEventListener('pointermove', trackHost)
    host.addEventListener('pointerleave', releasePointer)
    window.addEventListener('pointermove', trackWindow, { passive: true })
    window.addEventListener('pointerdown', trackWindow, { passive: true })
    document.documentElement.addEventListener('pointerleave', releasePointer)

    let usingGlb = false
    let mixer: THREE.AnimationMixer | null = null
    let currentAction: THREE.AnimationAction | null = null
    const glbActions = new Map<BiggieMood, THREE.AnimationAction>()

    const resolveAction = (nextMood: BiggieMood) => {
      const keyMood: BiggieMood = nextMood === 'blink' ? 'idle' : nextMood
      return glbActions.get(keyMood) ?? glbActions.get('idle') ?? null
    }

    const playGlbMood = (nextMood: BiggieMood) => {
      const action = resolveAction(nextMood)
      if (!action || action === currentAction) return
      action.reset().fadeIn(0.24).play()
      if (currentAction) currentAction.fadeOut(0.24)
      currentAction = action
    }

    const applyGlbStatic = (nextMood: BiggieMood) => {
      for (const action of glbActions.values()) action.stop()
      const action = resolveAction(nextMood)
      if (!action) return
      action.reset().setEffectiveWeight(1).play()
      mixer?.update(0)
      currentAction = action
    }

    if (modelUrl) {
      const loader = new GLTFLoader()
      loader.load(
        modelUrl,
        (gltf: GLTF) => {
          if (disposed) {
            gltf.scene.traverse((object) => {
              if (object instanceof THREE.Mesh) {
                object.geometry.dispose()
                const materials = Array.isArray(object.material) ? object.material : [object.material]
                for (const material of materials) material.dispose()
              }
            })
            return
          }
          robot.visible = false
          platform.visible = false
          const bounds = new THREE.Box3().setFromObject(gltf.scene)
          const modelSize = bounds.getSize(new THREE.Vector3())
          const center = bounds.getCenter(new THREE.Vector3())
          const scale = modelSize.y > 0.0001 ? 2.15 / modelSize.y : 1
          gltf.scene.scale.setScalar(scale)
          gltf.scene.position.set(-center.x * scale, 1.05 - center.y * scale, -center.z * scale)
          scene.add(gltf.scene)

          mixer = new THREE.AnimationMixer(gltf.scene)
          for (const clip of gltf.animations) {
            const clipName = clip.name.toLowerCase()
            for (const candidate of BIGGIE_MOODS) {
              if (clipName === candidate || clipName.includes(candidate)) {
                if (!glbActions.has(candidate)) glbActions.set(candidate, mixer.clipAction(clip))
              }
            }
          }
          usingGlb = true
          if (reducedMotion) applyGlbStatic(liveRef.current.mood)
          else playGlbMood(liveRef.current.mood)
          onStatusRef.current?.('glb')
        },
        undefined,
        () => {
          if (disposed) return
          usingGlb = false
          robot.visible = true
          platform.visible = !stage
          onStatusRef.current?.('fallback')
        },
      )
    } else {
      onStatusRef.current?.('procedural')
    }

    let onScreen = true
    const visibilityObserver = new IntersectionObserver((entries) => {
      onScreen = entries[0]?.isIntersecting ?? true
    }, { threshold: 0.01 })
    visibilityObserver.observe(host)

    let needsRender = true
    const resize = () => {
      const width = host.clientWidth || 1
      const height = host.clientHeight || 1
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      needsRender = true
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(host)
    resize()

    let elapsed = 0
    let moodChangedAt = 0
    let lastMood: BiggieMood | null = null
    let lastFrame = 0
    let nextBlinkAt = 2.4
    let blinkUntil = 0
    let nextEmitAt = 0
    let wasAirborne = false
    let landingBurst = false
    let nextTrailAt = 0
    let presented = false
    const frameInterval = 1000 / (bust ? 30 : 60)

    // Draw the frame; the first one tells the caller Biggie is on screen.
    const present = () => {
      renderer.render(scene, camera)
      if (!presented) {
        presented = true
        onReadyRef.current?.()
      }
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const live = liveRef.current
      // The first frame is drawn even off screen, so a caller waiting for it (an entrance) is never stuck.
      if (disposed || (presented && !onScreen) || live.paused || document.hidden) return
      if (now - lastFrame < frameInterval - 1) return
      const dt = lastFrame === 0 ? 0.016 : Math.min((now - lastFrame) / 1000, 0.05)
      lastFrame = now

      const requested = live.mood
      const activeMood = reducedMotion ? CALM_MOOD[requested] ?? requested : requested
      if (activeMood !== lastMood) {
        lastMood = activeMood
        moodChangedAt = elapsed
        nextEmitAt = elapsed + 0.15
        needsRender = true
        if (activeMood === 'celebrate') resetConfetti()
        if (activeMood === 'land' && !reducedMotion) landingBurst = true
      }

      if (reducedMotion) {
        if (!needsRender) return
        needsRender = false
        orbit.visible = false
        confetti.visible = false
        dizzyStars.visible = false
        headingNow = 0
        if (usingGlb) {
          if (mixer) mixer.stopAllAction()
          applyGlbStatic(activeMood)
        } else {
          Object.assign(pose, targetPose(activeMood, 0, 0))
          applyPose(0, 0, 1, 0, activeMood, 0, 1, true)
        }
        present()
        return
      }

      elapsed += dt
      const since = elapsed - moodChangedAt
      if (elapsed > nextBlinkAt) {
        blinkUntil = elapsed + 0.13
        nextBlinkAt = elapsed + 2.6 + Math.random() * 2.4
      }
      const blinkAmount = elapsed < blinkUntil ? 0 : 1

      // Walking turns the body; the cursor pulls the head and eyes less while Biggie is on the move.
      const wantedHeading = activeMood === 'cartwheel' ? 0 : live.heading
      headingNow += (wantedHeading - headingNow) * (1 - Math.exp(-dt * (activeMood === 'cartwheel' ? 14 : 7)))
      const walking = Math.abs(wantedHeading) > 0.3 || activeMood === 'cartwheel'
      const travel: 1 | -1 = live.travel === -1 ? -1 : 1
      const gain = (live.lookAtPointer === 'window' ? 2.6 : 1) * (walking ? 0.35 : 1)
      const pointerX = pointer.active && live.lookAtPointer !== 'none' ? pointer.x : 0
      const pointerY = pointer.active && live.lookAtPointer !== 'none' ? pointer.y : 0
      const focus = live.focusPoint
      if (focus) {
        const rect = host.getBoundingClientRect()
        focusAim.x = THREE.MathUtils.clamp((focus.x - (rect.left + rect.width / 2)) / Math.max(300, rect.width * 2.4), -1, 1)
        focusAim.y = THREE.MathUtils.clamp(-(focus.y - (rect.top + rect.height * 0.3)) / Math.max(260, rect.height * 1.7), -1, 1)
      }
      focusAmount += ((focus ? 1 : 0) - focusAmount) * (1 - Math.exp(-dt * 5.5))

      if (!usingGlb) {
        const target = targetPose(activeMood, elapsed, since, travel)
        const blend = 1 - Math.exp(-dt * (SNAPPY_MOODS.has(activeMood) ? 16 : 9))
        const fast = 1 - Math.exp(-dt * 14)
        for (const poseKey of POSE_KEYS) {
          if (ANGLE_KEYS.has(poseKey)) {
            const diff = Math.atan2(Math.sin(target[poseKey] - pose[poseKey]), Math.cos(target[poseKey] - pose[poseKey]))
            if (Math.abs(diff) < 0.7) pose[poseKey] = target[poseKey]
            else pose[poseKey] += diff * fast
          } else {
            pose[poseKey] += (target[poseKey] - pose[poseKey]) * blend
          }
        }
        applyPose(pointerX, pointerY, gain, elapsed, activeMood, since, blinkAmount)

        parts.head.getWorldPosition(headWorld)
        orbit.visible = activeMood === 'think'
        if (orbit.visible) {
          orbit.position.set(headWorld.x, headWorld.y + 0.86, headWorld.z)
          orbit.rotation.y = since * 2.2
          orbit.children.forEach((child, index) => {
            child.position.y = Math.sin(since * 3 + index * 2.1) * 0.055
          })
        }
        const expressionNow = live.expression ?? expressionForMood(activeMood, since)
        dizzyStars.visible = expressionNow === 'dizzy'
        if (dizzyStars.visible) {
          dizzyStars.children.forEach((child, index) => {
            const angle = elapsed * 4 + (index / 3) * Math.PI * 2
            child.position.set(headWorld.x + Math.cos(angle) * 0.46, headWorld.y + 0.42 + Math.sin(angle * 2) * 0.04, headWorld.z + Math.sin(angle) * 0.46)
          })
        }

        // Floating symbols above the head.
        const emitter = FX_EMITTERS[activeMood]
        if (emitter && elapsed >= nextEmitAt) {
          nextEmitAt = elapsed + emitter.every * (0.8 + Math.random() * 0.4)
          scratch.set(headWorld.x + (Math.random() - 0.5) * 0.5, headWorld.y + 0.5, headWorld.z + 0.15)
          scratchVelocity.set((Math.random() - 0.5) * 0.25, 0.42 + Math.random() * 0.18, 0)
          emit(emitter.kind, scratch, scratchVelocity, 1.7 + Math.random() * 0.5, emitter.kind === 'ha' ? 0.3 : 0.24, 0.5, (Math.random() - 0.5) * 1.2)
        }

        if (activeMood === 'run' && elapsed >= nextTrailAt) {
          nextTrailAt = elapsed + 0.13
          // Puffs drift away behind Biggie, against the way he is running.
          const behind = -Math.sign(headingNow || 1)
          scratch.set(pose.rootX + behind * 0.12 + (Math.random() - 0.5) * 0.1, 0.06, (Math.random() - 0.5) * 0.2)
          scratchVelocity.set(behind * (0.9 + Math.random() * 0.4), 0.2 + Math.random() * 0.15, 0)
          emit('puff', scratch, scratchVelocity, 0.55, 0.2, 1.6)
        }
        if (activeMood === 'fly' && since > 0.45 && since < 2.1 && elapsed >= nextTrailAt) {
          nextTrailAt = elapsed + 0.09
          const behind = -travel
          parts.leftLeg.foot.getWorldPosition(scratch)
          scratch.x += behind * 0.1
          scratchVelocity.set(behind * (1.4 + Math.random() * 0.6), (Math.random() - 0.5) * 0.3, 0)
          emit('star', scratch, scratchVelocity, 0.6, 0.13, -0.4, (Math.random() - 0.5) * 6)
        }
        if (activeMood === 'cheer' && elapsed >= nextTrailAt) {
          nextTrailAt = elapsed + 0.42
          scratch.set(headWorld.x + (Math.random() - 0.5) * 0.9, headWorld.y + 0.35, headWorld.z + 0.2)
          scratchVelocity.set((Math.random() - 0.5) * 0.6, 0.7 + Math.random() * 0.3, 0)
          emit('star', scratch, scratchVelocity, 1.1, 0.16, 0.3, (Math.random() - 0.5) * 3)
        }

        // Dust puffs whenever Biggie lands (or drops in from above the page).
        const airborne = pose.rootY > 0.09
        if (landingBurst || (wasAirborne && pose.rootY < 0.03)) {
          landingBurst = false
          for (let index = 0; index < 6; index += 1) {
            const angle = (index / 6) * Math.PI * 2
            scratch.set(pose.rootX + Math.cos(angle) * 0.2, 0.08, Math.sin(angle) * 0.2)
            scratchVelocity.set(Math.cos(angle) * 0.7, 0.12, Math.sin(angle) * 0.5)
            emit('puff', scratch, scratchVelocity, 0.7, 0.26, 1.4)
          }
        }
        if (airborne) wasAirborne = true
        else if (pose.rootY < 0.03) wasAirborne = false

        confetti.visible = activeMood === 'celebrate'
        if (confetti.visible) {
          for (const item of confettiPieces) {
            item.piece.position.y -= item.speed * dt
            item.piece.position.x += Math.sin(elapsed * 2 + item.piece.position.z * 3) * 0.08 * dt
            item.piece.rotation.x += item.spin.x * dt
            item.piece.rotation.y += item.spin.y * dt
            item.piece.rotation.z += item.spin.z * dt
            if (item.piece.position.y < 0.05) {
              item.piece.position.set((Math.random() - 0.5) * 2.7, confettiTop + 0.3 + Math.random() * 0.55, (Math.random() - 0.5) * 1.5)
            }
          }
        }
      } else {
        orbit.visible = activeMood === 'think'
        if (orbit.visible) {
          orbit.position.set(0, 2.62, 0)
          orbit.rotation.y += dt * 2.2
        }
        confetti.visible = activeMood === 'celebrate'
        if (confetti.visible) {
          for (const item of confettiPieces) {
            item.piece.position.y -= item.speed * dt
            item.piece.rotation.x += item.spin.x * dt
            item.piece.rotation.y += item.spin.y * dt
            if (item.piece.position.y < 0.05) {
              item.piece.position.set((Math.random() - 0.5) * 2.7, confettiTop + 0.25 + Math.random() * 0.5, (Math.random() - 0.5) * 1.5)
            }
          }
        }
        playGlbMood(activeMood)
        mixer?.update(dt)
      }

      for (const particle of particles) {
        if (particle.life <= 0) continue
        particle.life -= dt
        if (particle.life <= 0) {
          particle.sprite.visible = false
          particle.material.opacity = 0
          continue
        }
        const progress = 1 - particle.life / particle.max
        particle.sprite.position.addScaledVector(particle.velocity, dt)
        if (particle.kind === 'puff') particle.velocity.multiplyScalar(0.9)
        else particle.sprite.position.x += Math.sin(elapsed * 3 + particle.max * 10) * 0.05 * dt
        const scale = particle.base * (1 + progress * particle.grow)
        particle.sprite.scale.set(scale, scale, 1)
        particle.material.rotation += particle.spin * dt
        const fadeIn = Math.min(1, progress / 0.12)
        const fadeOut = 1 - Math.max(0, (progress - 0.55) / 0.45)
        particle.material.opacity = (particle.kind === 'puff' ? 0.55 : 1) * fadeIn * fadeOut
      }

      present()
    }
    // Compile every shader before the first frame (in parallel where the GPU driver allows), so the
    // page never stalls and the first frame Biggie shows is already the finished model.
    const start = () => {
      if (!disposed) raf = requestAnimationFrame(frame)
    }
    renderer.compileAsync(scene, camera).then(start, start)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      host.removeEventListener('pointermove', trackHost)
      host.removeEventListener('pointerleave', releasePointer)
      window.removeEventListener('pointermove', trackWindow)
      window.removeEventListener('pointerdown', trackWindow)
      document.documentElement.removeEventListener('pointerleave', releasePointer)
      mixer?.stopAllAction()
      disposeScene(scene)
      for (const material of fxMaterials) material.dispose()
      for (const texture of fxTextures.values()) texture.dispose()
      shadowTexture.dispose()
      shadowMaterial.dispose()
      envTarget?.dispose()
      renderer.dispose()
    }
  }, [modelUrl, reducedMotion, view])

  const boxStyle = width || height
    ? { width: width ?? height, height: height ?? width }
    : size === 'full' ? undefined : { width: size, height: size }

  if (webglFailed) {
    const base = width ?? height ?? (size === 'full' ? 96 : size)
    const badgeSize = Math.max(24, Math.round(Math.min(base, 96) * 0.72))
    return (
      <div
        className={cn('grid shrink-0 place-items-center', size === 'full' && !width && 'aspect-square w-full', className)}
        style={boxStyle}
        role="img"
        aria-label={`${label ?? 'Biggie, SENTRAVA site safety companion'} (2D fallback because WebGL is unavailable)`}
      >
        <BiggieBadge size={badgeSize} animated />
      </div>
    )
  }

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label={label ?? 'Biggie, SENTRAVA’s animated 3D site safety companion'}
      data-biggie-mood={mood}
      className={cn('relative shrink-0 select-none overflow-hidden', size === 'full' && !width && 'aspect-square w-full', className)}
      style={boxStyle}
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
    </div>
  )
}
