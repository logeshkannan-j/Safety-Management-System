import type { BiggieMood } from './biggie-mood'

/**
 * Full-body pose for the procedural Biggie. Limbs are posed with explicit upper-limb and forearm
 * directions in robot space (+X = Biggie's left / viewer's right, +Y up, +Z toward the viewer), so the
 * ball-jointed shoulders, elbows, hips and knees hit readable gestures. Stunt angles (flip, cartwheel,
 * spin) rotate the whole body around the hips.
 */
export interface Pose {
  rootY: number
  rootX: number
  rootRotY: number
  rootRotZ: number
  rootLean: number
  squash: number
  headRotX: number
  headRotY: number
  headRotZ: number
  leftUpperX: number
  leftUpperY: number
  leftUpperZ: number
  leftForeX: number
  leftForeY: number
  leftForeZ: number
  leftWristZ: number
  leftWristX: number
  leftCurl: number
  leftPoint: number
  rightUpperX: number
  rightUpperY: number
  rightUpperZ: number
  rightForeX: number
  rightForeY: number
  rightForeZ: number
  rightWristZ: number
  rightWristX: number
  rightCurl: number
  rightPoint: number
  leftLegX: number
  leftLegY: number
  leftLegZ: number
  leftKnee: number
  leftFoot: number
  rightLegX: number
  rightLegY: number
  rightLegZ: number
  rightKnee: number
  rightFoot: number
  eyeLookX: number
  eyeLookY: number
  earGlow: number
  micGlow: number
  tabletTilt: number
  /** 1 = tablet in the right hand, 0 = stowed so both hands are free. */
  tabletShow: number
  /** Backflip (around the hips, radians). */
  stuntX: number
  /** Cartwheel (around the hips, radians). */
  stuntZ: number
  /** Pirouette (radians). */
  spinY: number
  /** 0 = warm amber glow, 1 = red warning glow. */
  heat: number
}

/** Neutral stance: left hand presents forward with the index finger half raised; right hand cradles the tablet. */
export const BASE_POSE: Pose = {
  rootY: 0, rootX: 0, rootRotY: 0, rootRotZ: 0, rootLean: 0, squash: 0,
  headRotX: 0, headRotY: 0, headRotZ: 0,
  leftUpperX: 0.6, leftUpperY: -0.6, leftUpperZ: 0.32,
  leftForeX: 0.56, leftForeY: 0.12, leftForeZ: 0.72,
  leftWristZ: 0, leftWristX: 0, leftCurl: 0.3, leftPoint: 0.55,
  rightUpperX: -0.22, rightUpperY: -0.86, rightUpperZ: 0.46,
  rightForeX: 0.28, rightForeY: 0.05, rightForeZ: 0.96,
  rightWristZ: 0, rightWristX: 0, rightCurl: 1.02, rightPoint: 0,
  leftLegX: 0.09, leftLegY: -1, leftLegZ: 0.01, leftKnee: 0.04, leftFoot: 0,
  rightLegX: -0.09, rightLegY: -1, rightLegZ: 0.01, rightKnee: 0.04, rightFoot: 0,
  eyeLookX: 0, eyeLookY: 0, earGlow: 0.35, micGlow: 0.35, tabletTilt: 0,
  tabletShow: 1, stuntX: 0, stuntZ: 0, spinY: 0, heat: 0,
}

export const POSE_KEYS = Object.keys(BASE_POSE) as (keyof Pose)[]

/** Keys blended along the shortest arc, so a finished 360° flip settles at 0 instead of unwinding. */
export const ANGLE_KEYS = new Set<keyof Pose>(['stuntX', 'stuntZ', 'spinY'])

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const smooth = (value: number) => {
  const x = clamp01(value)
  return x * x * (3 - 2 * x)
}
const easeInOut = (value: number) => {
  const x = clamp01(value)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

type Vec = [number, number, number]

/** Pose both arms symmetrically: vectors are given for the left arm and mirrored for the right. */
function mirrorArms(pose: Pose, upper: Vec, fore: Vec, curl: number) {
  ;[pose.leftUpperX, pose.leftUpperY, pose.leftUpperZ] = upper
  ;[pose.leftForeX, pose.leftForeY, pose.leftForeZ] = fore
  pose.rightUpperX = -upper[0]
  pose.rightUpperY = upper[1]
  pose.rightUpperZ = upper[2]
  pose.rightForeX = -fore[0]
  pose.rightForeY = fore[1]
  pose.rightForeZ = fore[2]
  pose.leftCurl = curl
  pose.rightCurl = curl
  pose.leftPoint = 0
  pose.rightPoint = 0
  pose.leftWristZ = 0
  pose.rightWristZ = 0
  pose.tabletShow = 0
}

function setLeftArm(pose: Pose, upper: Vec, fore: Vec, curl: number, point = 0) {
  ;[pose.leftUpperX, pose.leftUpperY, pose.leftUpperZ] = upper
  ;[pose.leftForeX, pose.leftForeY, pose.leftForeZ] = fore
  pose.leftCurl = curl
  pose.leftPoint = point
}

function setRightArm(pose: Pose, upper: Vec, fore: Vec, curl: number, point = 0) {
  ;[pose.rightUpperX, pose.rightUpperY, pose.rightUpperZ] = upper
  ;[pose.rightForeX, pose.rightForeY, pose.rightForeZ] = fore
  pose.rightCurl = curl
  pose.rightPoint = point
}

/** Crouch with flat feet: thighs swing forward, knees bend back, ankles compensate. */
function crouch(pose: Pose, amount: number) {
  const thigh = 0.3 * amount
  const knee = 0.95 * amount
  pose.leftLegZ = thigh
  pose.rightLegZ = thigh
  pose.leftKnee = 0.04 + knee
  pose.rightKnee = 0.04 + knee
  pose.leftFoot = Math.atan(thigh) - knee
  pose.rightFoot = Math.atan(thigh) - knee
  pose.rootY = -0.075 * amount
}

function dizzyWobble(pose: Pose, since: number) {
  const w = since * 2.4
  pose.rootRotZ = Math.sin(w) * 0.13
  pose.rootLean = Math.cos(w) * 0.09
  pose.rootX = Math.sin(w) * 0.05
  pose.rootRotY = Math.sin(w * 0.5) * 0.15
  pose.rootY = 0
  pose.headRotZ = -Math.sin(w + 0.6) * 0.2
  pose.headRotX = Math.cos(w + 0.6) * 0.1
  pose.headRotY = Math.sin(w * 0.7) * 0.1
  mirrorArms(pose, [0.32, -1, Math.sin(w) * 0.25], [0.25, -1, 0.15 + Math.sin(w + 0.5) * 0.2], 0.35)
  pose.leftKnee = 0.18 + Math.max(0, Math.sin(w)) * 0.2
  pose.rightKnee = 0.18 + Math.max(0, -Math.sin(w)) * 0.2
  pose.leftLegX = 0.1
  pose.rightLegX = -0.1
  pose.eyeLookX = 0
  pose.eyeLookY = 0
  pose.earGlow = 0.4 + Math.sin(since * 8) * 0.3
}

/**
 * Target pose for a mood at time `t`, `since` seconds after the mood started. `dir` is the direction of
 * travel across the screen (+1 right, −1 left) for moves that roll or fly sideways.
 */
export function targetPose(mood: BiggieMood, t: number, since: number, dir: 1 | -1 = 1): Pose {
  const pose: Pose = { ...BASE_POSE }

  // Always-on micro life: breathing, slow weight shift and a roving head/eye drift.
  pose.rootY = Math.sin(t * 1.55) * 0.012
  pose.rootX = Math.sin(t * 0.62) * 0.015
  pose.rootRotZ = Math.sin(t * 0.62) * 0.02
  pose.rootRotY = Math.sin(t * 0.36) * 0.06
  pose.headRotX = Math.sin(t * 0.8) * 0.026 + 0.012
  pose.headRotY = Math.sin(t * 0.4 + 0.6) * 0.09
  pose.headRotZ = Math.sin(t * 0.52 + 1.1) * 0.03
  pose.leftUpperX = BASE_POSE.leftUpperX + Math.sin(t * 1.0) * 0.03
  pose.leftUpperY = BASE_POSE.leftUpperY + Math.sin(t * 1.2) * 0.025
  pose.leftForeX = BASE_POSE.leftForeX + Math.sin(t * 1.3) * 0.05
  pose.leftForeY = BASE_POSE.leftForeY + Math.sin(t * 1.05 + 0.4) * 0.035
  pose.leftWristZ = Math.sin(t * 0.9) * 0.12
  pose.rightUpperY = BASE_POSE.rightUpperY + Math.sin(t * 1.25) * 0.012
  pose.rightForeY = BASE_POSE.rightForeY + Math.sin(t * 1.4) * 0.02
  pose.eyeLookX = Math.sin(t * 0.4 + 0.6) * 0.22
  pose.eyeLookY = Math.sin(t * 0.63) * 0.08
  pose.earGlow = 0.36 + 0.14 * Math.sin(t * 2.1)
  pose.micGlow = 0.3 + 0.1 * Math.sin(t * 1.7 + 1)
  pose.leftCurl = BASE_POSE.leftCurl + Math.sin(t * 0.8) * 0.035

  switch (mood) {
    case 'blink':
      break

    case 'idle': {
      // Calm and attentive: slow breathing, a look around now and then, and a glance at the tablet.
      const glance = Math.sin(t * 0.31)
      const look = glance > 0.86 ? (glance - 0.86) * 7 : glance < -0.86 ? (glance + 0.86) * 7 : 0
      pose.headRotY += look * 0.3
      pose.eyeLookX += look * 0.45
      const check = Math.sin(t * 0.19 + 1.3)
      const reading = check > 0.9 ? (check - 0.9) * 10 : 0
      pose.headRotX += reading * 0.2
      pose.headRotY -= reading * 0.2
      pose.eyeLookX -= reading * 0.45
      pose.eyeLookY += reading * 0.55
      pose.rightForeY += reading * 0.16
      pose.tabletTilt -= reading * 0.18
      pose.earGlow = 0.4 + Math.sin(t * 1.55) * 0.08
      break
    }

    case 'wave': {
      const waveAngle = Math.sin(since * 9) * 0.62
      setLeftArm(pose, [0.66, 0.46, 0.1], [Math.sin(waveAngle) * 0.72 + 0.08, Math.cos(waveAngle) * 0.7 + 0.12, 0.16], 0.06)
      pose.leftWristZ = Math.sin(since * 9 + 0.5) * 0.25
      pose.headRotZ = -0.1
      pose.headRotX = -0.03
      pose.headRotY = 0.05
      pose.rootRotY = 0.06 + Math.sin(since * 2.4) * 0.03
      pose.rootRotZ = 0.02 + Math.sin(since * 2.4) * 0.022
      pose.rootX = Math.sin(since * 2.4) * 0.012
      pose.rootY = Math.abs(Math.sin(since * 2.4)) * 0.02
      pose.earGlow = 0.72 + Math.sin(since * 6) * 0.2
      pose.micGlow = 0.4
      pose.eyeLookX = 0.12
      pose.eyeLookY = 0.04
      break
    }

    case 'walk': {
      const phase = since * 6.4
      const stride = Math.sin(phase)
      const liftL = Math.max(0, Math.sin(phase + 1.15))
      const liftR = Math.max(0, Math.sin(phase + Math.PI + 1.15))
      pose.rootY = Math.abs(Math.sin(phase)) * 0.05
      pose.rootRotY = Math.sin(phase * 0.5) * 0.07
      pose.rootRotZ = stride * 0.03
      pose.rootX = stride * 0.012
      pose.headRotX = 0.02 + Math.sin(phase * 2) * 0.02
      pose.headRotZ = -stride * 0.025
      pose.headRotY = 0
      pose.leftLegX = 0.04
      pose.leftLegZ = stride * 0.52
      pose.leftKnee = 0.06 + liftL * 0.95
      pose.leftFoot = -stride * 0.12
      pose.rightLegX = -0.04
      pose.rightLegZ = -stride * 0.52
      pose.rightKnee = 0.06 + liftR * 0.95
      pose.rightFoot = stride * 0.12
      setLeftArm(pose, [0.42, -0.84, -stride * 0.46 + 0.1], [0.34, -0.38, -stride * 0.42 + 0.5], 0.72)
      pose.leftWristZ = 0
      setRightArm(pose, [-0.24, -0.86, 0.42], [0.26, 0.04 + Math.sin(phase * 2) * 0.03, 0.95], 1.02)
      pose.tabletTilt = Math.sin(phase * 2) * 0.045
      pose.eyeLookX = 0
      pose.eyeLookY = 0
      pose.earGlow = 0.55 + Math.sin(phase * 2) * 0.16
      pose.micGlow = 0.35
      break
    }

    case 'talk': {
      const beat = since * 3.1
      setLeftArm(pose, [0.56, -0.5, 0.32], [0.34 + Math.sin(beat) * 0.3, 0.2 + Math.sin(beat * 0.9 + 0.6) * 0.2, 0.8], 0.1 + Math.sin(beat * 0.7) * 0.06)
      pose.leftWristZ = Math.sin(beat + 0.8) * 0.3
      pose.leftWristX = Math.sin(beat * 1.3) * 0.15
      pose.headRotX = Math.sin(since * 6.2) * 0.045 + 0.01
      pose.headRotZ = Math.sin(since * 2.7) * 0.05
      pose.headRotY = Math.sin(since * 1.8) * 0.07
      pose.rootRotY = Math.sin(since * 1.9) * 0.05
      pose.rootY = Math.sin(since * 3.2) * 0.014 + Math.sin(t * 1.55) * 0.008
      pose.rootRotZ = Math.sin(since * 1.6) * 0.022
      pose.rightUpperY = -0.86 + Math.sin(since * 2.6) * 0.03
      pose.rightForeY = 0.05 + Math.sin(since * 2.6) * 0.04
      pose.tabletTilt = Math.sin(since * 3.2) * 0.05
      pose.earGlow = 0.62 + Math.abs(Math.sin(since * 7.5)) * 0.5
      pose.micGlow = 0.5 + Math.abs(Math.sin(since * 7.5)) * 0.6
      pose.eyeLookX = 0.06
      break
    }

    case 'listen': {
      pose.rootLean = 0.06
      pose.rootRotY = -0.05
      pose.rootRotZ = -0.025
      pose.rootX = 0
      pose.rootY = Math.sin(t * 1.55) * 0.008
      pose.headRotX = 0.05
      pose.headRotZ = -0.13
      pose.headRotY = 0.02
      setLeftArm(pose, [0.56, 0.26, 0.25], [-0.32 + Math.sin(since * 2.2) * 0.02, 0.9, 0.16], 0.55)
      pose.leftWristZ = -0.15
      pose.leftWristX = 0
      pose.eyeLookX = 0.22
      pose.eyeLookY = 0.05
      pose.earGlow = 0.9 + Math.sin(since * 5) * 0.32
      pose.micGlow = 0.55 + Math.sin(since * 5 + 1) * 0.25
      pose.rightForeY = 0.05 + Math.sin(t * 1.4) * 0.015
      break
    }

    case 'think': {
      const float = Math.sin(since * 2.2)
      pose.headRotZ = 0.14
      pose.headRotX = -0.08 + Math.sin(since * 1.5) * 0.02
      pose.headRotY = -0.06
      pose.rootRotY = -0.045
      pose.rootRotZ = -0.015
      pose.rootY = Math.sin(since * 1.4) * 0.008 + Math.sin(t * 1.55) * 0.008
      setLeftArm(pose, [0.12, -0.55, 0.82], [-0.6 + Math.sin(since * 4.6) * 0.025, 0.74 + float * 0.015, 0.32], 0.24, 0.95)
      pose.leftWristZ = 0.25
      pose.leftWristX = 0
      pose.rightForeY = 0.05 + Math.sin(since * 1.2) * 0.015
      pose.eyeLookX = 0.55
      pose.eyeLookY = -0.55
      pose.earGlow = 0.38 + float * 0.08
      break
    }

    case 'celebrate': {
      const beat = since * 5.2
      const jump = Math.max(0, Math.sin(beat))
      const landing = Math.max(0, -Math.sin(beat))
      pose.rootY = jump * 0.21
      pose.squash = jump * 0.07 - landing * 0.05
      pose.rootRotY = Math.sin(since * 2.6) * 0.16
      pose.rootRotZ = Math.sin(since * 5.2) * 0.045
      pose.rootX = Math.sin(since * 2.6) * 0.03
      pose.headRotX = -0.12
      pose.headRotZ = Math.sin(since * 5.2) * 0.06
      pose.headRotY = Math.sin(since * 2.6) * 0.1
      setLeftArm(pose, [0.58 + Math.sin(since * 5.2) * 0.06, 0.56, 0.12], [0.24 + Math.sin(since * 10.4) * 0.26, 0.92, 0.18], 0.05)
      pose.leftWristZ = Math.sin(since * 10.4) * 0.3
      pose.leftWristX = 0
      setRightArm(pose, [-0.56, -0.42 + Math.sin(beat) * 0.14, 0.4], [-0.12, 0.74 + Math.sin(beat) * 0.18, 0.5], 0.9)
      pose.tabletTilt = -0.12 + Math.sin(beat) * 0.1
      pose.leftKnee = 0.06 + jump * 0.3 + landing * 0.25
      pose.rightKnee = 0.06 + jump * 0.3 + landing * 0.25
      pose.leftFoot = -jump * 0.06
      pose.rightFoot = -jump * 0.06
      pose.eyeLookX = 0
      pose.eyeLookY = 0.15
      pose.earGlow = 1.0 + Math.sin(since * 10.4) * 0.25
      pose.micGlow = 0.8
      break
    }

    case 'dance': {
      const beat = since * 4.4
      const bounce = Math.abs(Math.sin(beat))
      const sway = Math.sin(beat * 0.5)
      const raiseTheRoof = Math.floor(since / 2.1) % 2 === 1
      pose.rootY = bounce * 0.07
      pose.squash = bounce * 0.02 - (1 - bounce) * 0.03
      pose.rootRotY = sway * 0.38
      pose.rootX = sway * 0.09
      pose.rootRotZ = sway * 0.06
      pose.headRotX = Math.sin(beat) * 0.08
      pose.headRotZ = -sway * 0.12
      pose.headRotY = sway * 0.15
      pose.leftLegX = 0.16
      pose.rightLegX = -0.16
      pose.leftKnee = 0.12 + Math.max(0, Math.sin(beat)) * 0.55
      pose.rightKnee = 0.12 + Math.max(0, -Math.sin(beat)) * 0.55
      pose.leftLegZ = Math.max(0, Math.sin(beat)) * 0.15
      pose.rightLegZ = Math.max(0, -Math.sin(beat)) * 0.15
      if (raiseTheRoof) {
        const pump = Math.abs(Math.sin(beat))
        mirrorArms(pose, [0.55, 0.5 + pump * 0.3, 0.15], [0.05, 1, 0.12], 0.1)
      } else {
        // Disco point: the left arm sweeps high-to-low while the right hand sits on the hip.
        const up = Math.sin(beat * 0.5)
        mirrorArms(pose, [0.78, -0.55, -0.05], [-0.75, -0.42, 0.18], 0.95)
        setLeftArm(pose, [0.6, 0.25 + up * 0.75, 0.3], [0.55, 0.35 + up * 0.75, 0.35], 0.78, 1)
      }
      pose.eyeLookX = sway * 0.3
      pose.earGlow = 0.8 + bounce * 0.5
      pose.micGlow = 0.6 + bounce * 0.4
      break
    }

    case 'flip': {
      const crouchEnd = 0.42
      const airEnd = 1.3
      const landEnd = 1.62
      pose.rootRotY = 0
      pose.rootRotZ = 0
      pose.rootX = 0
      if (since < crouchEnd) {
        const e = smooth(since / crouchEnd)
        crouch(pose, e)
        pose.squash = -0.06 * e
        pose.rootLean = 0.16 * e
        pose.headRotX = 0.12 * e
        mirrorArms(pose, [0.25, -0.6, -0.75 * e], [0.2, -0.7, -0.6 * e], 0.6)
      } else if (since < airEnd) {
        const u = (since - crouchEnd) / (airEnd - crouchEnd)
        const tuck = Math.sin(Math.PI * u)
        pose.rootY = 4 * 0.62 * u * (1 - u)
        // Mostly even rotation, like a real flip: a pure ease would bring Biggie upright while still high in the air.
        pose.stuntX = -Math.PI * 2 * (0.7 * u + 0.3 * easeInOut(u))
        pose.squash = 0.05 * (1 - tuck)
        pose.leftLegY = -1 + tuck * 0.55
        pose.rightLegY = -1 + tuck * 0.55
        pose.leftLegZ = tuck * 0.9
        pose.rightLegZ = tuck * 0.9
        pose.leftKnee = 0.3 + tuck * 1.45
        pose.rightKnee = 0.3 + tuck * 1.45
        mirrorArms(pose, [0.3, -0.45, 0.85], [-0.1, -0.6, 0.7], 0.8)
        pose.headRotX = 0.15 * tuck
      } else if (since < landEnd) {
        const e = 1 - smooth((since - airEnd) / (landEnd - airEnd))
        crouch(pose, e * 0.85)
        pose.squash = -0.08 * e
        mirrorArms(pose, [0.9, -0.2, 0.2], [1, 0, 0.1], 0.2)
      } else {
        // Ta-da!
        mirrorArms(pose, [0.55, 0.75, 0.2], [0.45, 0.9, 0.1], 0.05)
        pose.rootLean = -0.06
        pose.headRotX = -0.1
        pose.rootY = Math.abs(Math.sin((since - landEnd) * 5)) * 0.02
      }
      pose.earGlow = 1
      pose.micGlow = 0.8
      break
    }

    case 'spin': {
      const spinEnd = 1.7
      if (since < spinEnd) {
        const u = since / spinEnd
        const lift = Math.sin(Math.PI * u)
        pose.spinY = Math.PI * 4 * easeInOut(u)
        pose.rootY = lift * 0.08
        pose.rootRotY = 0
        mirrorArms(pose, [1, 0.12, 0], [1, 0.2, 0], 0.1)
        pose.headRotX = -0.08
        pose.rightKnee = 0.25 + lift * 0.55
        pose.rightLegZ = 0.2 * lift
        pose.leftKnee = 0.05
        pose.earGlow = 1
      } else {
        dizzyWobble(pose, since - spinEnd)
      }
      pose.tabletShow = 0
      break
    }

    case 'dizzy':
      dizzyWobble(pose, since)
      break

    case 'sleep': {
      const breathe = Math.sin(t * 1.3)
      const cycle = since % 7
      const startled = cycle > 6.1 && cycle < 6.5
      pose.headRotX = startled ? 0.02 : 0.36 + breathe * 0.03
      pose.headRotZ = 0.08
      pose.headRotY = 0
      pose.rootY = breathe * 0.012 - 0.01
      pose.squash = breathe * 0.012
      pose.rootRotY = 0
      pose.rootRotZ = 0.02
      pose.rootX = 0
      pose.rootLean = 0.05
      setLeftArm(pose, [0.2, -1, 0.08], [0.12, -1, 0.2], 0.45)
      pose.leftWristZ = 0
      setRightArm(pose, [-0.2, -1, 0.18], [0.3, -0.75, 0.55], 1.02)
      pose.tabletTilt = 0.25
      pose.leftKnee = 0.1
      pose.rightKnee = 0.1
      pose.eyeLookX = 0
      pose.eyeLookY = 0
      pose.earGlow = 0.08 + breathe * 0.04
      pose.micGlow = 0.08
      break
    }

    case 'surprised': {
      const hop = since < 0.3 ? Math.sin((since / 0.3) * Math.PI) : 0
      pose.rootY = hop * 0.1
      pose.squash = hop * 0.04
      pose.rootLean = -0.12
      pose.rootRotY = 0
      pose.headRotX = -0.12
      pose.headRotY = 0
      mirrorArms(pose, [0.62, 0.05, 0.55], [-0.25, 0.9, 0.35], 0.05)
      pose.leftKnee = 0.12
      pose.rightKnee = 0.12
      pose.eyeLookX = 0
      pose.eyeLookY = 0
      pose.earGlow = 1
      break
    }

    case 'sad': {
      pose.headRotX = 0.3 + Math.sin(t * 0.8) * 0.02
      pose.headRotZ = 0.07
      pose.headRotY = -0.05
      pose.rootLean = 0.06
      pose.rootY = -0.015 + Math.sin(t * 0.7) * 0.008
      pose.rootRotY = 0
      pose.rootX = 0
      pose.rootRotZ = Math.sin(t * 0.8) * 0.02
      setLeftArm(pose, [0.16, -1, 0.15], [0.08, -1, 0.3], 0.5)
      pose.leftWristZ = 0
      setRightArm(pose, [-0.15, -1, 0.2], [0.3, -0.7, 0.6], 1.02)
      pose.tabletTilt = 0.3
      pose.leftKnee = 0.08
      pose.rightKnee = 0.08
      pose.eyeLookX = 0
      pose.eyeLookY = 0.6
      pose.earGlow = 0.12
      pose.micGlow = 0.1
      break
    }

    case 'angry': {
      const stomp = Math.max(0, Math.sin(since * 5.4))
      mirrorArms(pose, [0.78, -0.55, -0.05], [-0.75, -0.42, 0.18], 1)
      pose.rightKnee = 0.05 + stomp * 0.55
      pose.rightLegZ = stomp * 0.2
      pose.headRotX = 0.1
      pose.headRotZ = Math.sin(since * 24) * 0.015
      pose.headRotY = Math.sin(since * 1.3) * 0.08
      pose.rootRotZ = Math.sin(since * 24) * 0.006
      pose.rootRotY = 0
      pose.rootLean = 0.05
      pose.eyeLookX = 0
      pose.eyeLookY = 0
      pose.heat = 1
      pose.earGlow = 1.1
      break
    }

    case 'love': {
      const sway = Math.sin(since * 2.2)
      pose.rootRotZ = sway * 0.06
      pose.rootX = sway * 0.025
      pose.rootRotY = sway * 0.08
      pose.headRotZ = Math.sin(since * 2.2 + 0.4) * 0.12
      pose.headRotX = -0.06
      pose.rootY = Math.abs(Math.sin(since * 4.4)) * 0.025
      mirrorArms(pose, [0.3, -0.7, 0.55], [-0.65, 0.35, 0.55], 0.55)
      pose.leftKnee = 0.08 + Math.max(0, sway) * 0.15
      pose.rightKnee = 0.08 + Math.max(0, -sway) * 0.15
      pose.earGlow = 0.9
      break
    }

    case 'confused': {
      pose.headRotZ = 0.22
      pose.headRotY = 0.12
      pose.headRotX = -0.02
      pose.rootRotZ = -0.03
      setLeftArm(pose, [0.72, 0.3, 0.2], [-0.5 + Math.sin(since * 14) * 0.08, 0.85, 0.05], 0.55)
      pose.leftWristZ = 0
      pose.eyeLookX = -0.4
      pose.eyeLookY = -0.5
      break
    }

    case 'shrug': {
      const lift = smooth(since / 0.35) * (1 - smooth((since - 1.4) / 0.4))
      mirrorArms(pose, [0.55, -0.75, 0.15], [0.8, 0.25 + lift * 0.2, 0.45], 0.15)
      pose.rootY = lift * 0.02
      pose.headRotZ = 0.14 * lift
      pose.headRotX = -0.04
      break
    }

    case 'salute': {
      const up = smooth(since / 0.35)
      setLeftArm(pose, [0.78, -0.6 + up * 0.85, 0.35], [-0.78, 0.45, 0.15], 0.02)
      pose.leftWristZ = 0.25
      pose.rootLean = -0.02
      pose.rootRotY = 0
      pose.rootRotZ = 0
      pose.rootX = 0
      pose.headRotX = -0.05
      pose.headRotY = 0
      pose.headRotZ = 0
      pose.leftKnee = 0.02
      pose.rightKnee = 0.02
      pose.eyeLookX = 0
      pose.eyeLookY = 0
      pose.earGlow = 0.8
      break
    }

    case 'facepalm': {
      setLeftArm(pose, [0.35, -0.4, 0.8], [-0.4, 0.78, 0.45], 0.15)
      pose.leftWristZ = 0
      pose.headRotX = 0.22
      pose.headRotY = Math.sin(since * 3.2) * 0.13
      pose.headRotZ = 0
      pose.rootLean = 0.05
      pose.rootRotY = 0
      break
    }

    case 'laugh': {
      const shake = Math.sin(since * 20)
      pose.rootLean = -0.1 + Math.sin(since * 7) * 0.05
      pose.rootY = Math.abs(shake) * 0.018
      pose.headRotX = -0.16 + shake * 0.03
      pose.headRotZ = Math.sin(since * 3.5) * 0.08
      mirrorArms(pose, [0.45, -0.85, 0.3], [-0.6, -0.15, 0.6], 0.4)
      pose.leftKnee = 0.1
      pose.rightKnee = 0.1
      pose.earGlow = 0.8 + Math.abs(shake) * 0.3
      break
    }

    case 'point': {
      // Point at what Biggie is talking about: to the viewer's left with the right hand (the tablet goes
      // away), or to the viewer's right with the left hand (the tablet stays in the right hand).
      const up = smooth(since / 0.3)
      if (dir < 0) {
        mirrorArms(pose, [0.78, -0.55, -0.05], [-0.75, -0.42, 0.18], 1)
        setRightArm(pose, [-0.9, -0.4 + up * 0.65, 0.35], [-0.92, 0.05 + up * 0.3, 0.3], 0.95, 1)
      } else {
        setLeftArm(pose, [0.9, -0.4 + up * 0.65, 0.35], [0.92, 0.05 + up * 0.3, 0.3], 0.95, 1)
        pose.leftWristZ = 0
      }
      pose.headRotY = 0.3 * dir
      pose.headRotX = -0.06
      pose.rootRotY = 0.12 * dir
      pose.eyeLookX = 0.7 * dir
      pose.eyeLookY = -0.3
      pose.earGlow = 0.8
      break
    }

    case 'dangle': {
      const kick = since * 9
      pose.rootRotZ = Math.sin(since * 3) * 0.14
      pose.rootRotY = Math.sin(since * 1.7) * 0.2
      pose.rootY = 0
      pose.leftLegZ = Math.sin(kick) * 0.45
      pose.rightLegZ = -Math.sin(kick) * 0.45
      pose.leftKnee = 0.35 + Math.max(0, Math.sin(kick)) * 0.7
      pose.rightKnee = 0.35 + Math.max(0, -Math.sin(kick)) * 0.7
      pose.leftFoot = 0.3
      pose.rightFoot = 0.3
      mirrorArms(pose, [0.7, 0.55 + Math.sin(since * 11) * 0.2, 0.15], [0.3, 0.95, 0.2 + Math.sin(since * 11 + 1) * 0.2], 0.1)
      pose.headRotX = -0.12
      pose.earGlow = 1
      break
    }

    case 'alert': {
      setLeftArm(pose, [0.55, 0.3, 0.55], [0.08, 1, 0.25], 0)
      pose.leftWristZ = 0
      setRightArm(pose, [-0.25, -0.6, 0.75], [0.2, 0.35, 0.95], 1.02)
      pose.tabletTilt = -0.25
      pose.rootLean = 0.04
      pose.rootY = Math.abs(Math.sin(since * 7)) * 0.02
      pose.headRotX = 0
      pose.heat = 0.6 + Math.max(0, Math.sin(since * 10)) * 0.4
      pose.earGlow = 1.2
      break
    }

    case 'run': {
      const phase = since * 11.5
      const stride = Math.sin(phase)
      const liftL = Math.max(0, Math.sin(phase + 1.2))
      const liftR = Math.max(0, Math.sin(phase + Math.PI + 1.2))
      pose.rootY = 0.03 + Math.abs(Math.sin(phase)) * 0.08
      pose.rootLean = 0.22
      pose.rootRotY = Math.sin(phase) * 0.08
      pose.rootRotZ = stride * 0.035
      pose.rootX = 0
      pose.headRotX = -0.14 + Math.sin(phase * 2) * 0.03
      pose.headRotY = 0
      pose.headRotZ = -stride * 0.03
      pose.leftLegX = 0.05
      pose.rightLegX = -0.05
      pose.leftLegZ = stride * 0.85
      pose.rightLegZ = -stride * 0.85
      pose.leftKnee = 0.2 + liftL * 1.35
      pose.rightKnee = 0.2 + liftR * 1.35
      pose.leftFoot = -stride * 0.25
      pose.rightFoot = stride * 0.25
      // Arms pump opposite the legs with the elbows bent.
      setLeftArm(pose, [0.3, -0.85, -stride * 0.75], [0.22, 0.12 - stride * 0.22, 0.95], 0.95)
      setRightArm(pose, [-0.3, -0.85, stride * 0.75], [-0.22, 0.12 + stride * 0.22, 0.95], 0.95)
      pose.leftWristZ = 0
      pose.rightWristZ = 0
      pose.tabletShow = 0
      pose.eyeLookX = 0
      pose.eyeLookY = -0.1
      pose.earGlow = 0.9 + Math.abs(stride) * 0.3
      pose.micGlow = 0.6
      break
    }

    case 'jump': {
      const crouchEnd = 0.2
      const airEnd = 0.8
      const landEnd = 1.02
      pose.rootRotY = 0
      pose.rootRotZ = 0
      pose.rootX = 0
      if (since < crouchEnd) {
        const e = smooth(since / crouchEnd)
        crouch(pose, e * 0.8)
        pose.squash = -0.05 * e
        mirrorArms(pose, [0.35, -0.8, -0.5 * e], [0.3, -0.8, -0.3 * e], 0.7)
        pose.headRotX = 0.08 * e
      } else if (since < airEnd) {
        // Star jump: arms and legs spread wide at the top.
        const u = (since - crouchEnd) / (airEnd - crouchEnd)
        const spread = Math.sin(Math.PI * u)
        pose.rootY = 4 * 0.58 * u * (1 - u)
        pose.squash = 0.06 * Math.max(0, 1 - u * 3)
        mirrorArms(pose, [0.55 + spread * 0.3, 0.2 + spread * 0.75, 0.15], [0.45 + spread * 0.2, 0.75 + spread * 0.2, 0.1], 0.05)
        pose.leftLegX = 0.05 + spread * 0.42
        pose.rightLegX = -0.05 - spread * 0.42
        pose.leftKnee = 0.1 + (1 - spread) * 0.3
        pose.rightKnee = 0.1 + (1 - spread) * 0.3
        pose.leftFoot = 0.2 * spread
        pose.rightFoot = 0.2 * spread
        pose.headRotX = -0.12 * spread
      } else if (since < landEnd) {
        const e = 1 - smooth((since - airEnd) / (landEnd - airEnd))
        crouch(pose, e * 0.75)
        pose.squash = -0.07 * e
        mirrorArms(pose, [0.85, -0.25, 0.25], [0.9, 0.05, 0.2], 0.3)
      } else {
        mirrorArms(pose, [0.55, 0.7, 0.2], [0.35, 0.95, 0.1], 0.05)
        pose.rootY = Math.abs(Math.sin((since - landEnd) * 6)) * 0.02
      }
      pose.earGlow = 1
      pose.micGlow = 0.8
      break
    }

    case 'cheer': {
      const beat = since * 6.2
      const pumpL = Math.max(0, Math.sin(beat))
      const pumpR = Math.max(0, -Math.sin(beat))
      const hop = Math.abs(Math.sin(beat))
      pose.rootY = hop * 0.06
      pose.squash = hop * 0.03 - (1 - hop) * 0.02
      pose.rootRotY = Math.sin(beat * 0.5) * 0.12
      pose.rootRotZ = 0
      pose.headRotX = -0.1 + Math.sin(beat) * 0.04
      pose.headRotZ = Math.sin(beat) * 0.06
      // Fist pumps: one fist punches up while the other pulls in to the chest.
      setLeftArm(pose, [0.35, -0.2 + pumpL * 1.1, 0.35 - pumpL * 0.2], [0.1, -0.1 + pumpL * 1.1, 0.8 - pumpL * 0.7], 1)
      setRightArm(pose, [-0.35, -0.2 + pumpR * 1.1, 0.35 - pumpR * 0.2], [-0.1, -0.1 + pumpR * 1.1, 0.8 - pumpR * 0.7], 1)
      pose.leftWristZ = 0
      pose.rightWristZ = 0
      pose.tabletShow = 0
      crouch(pose, (1 - hop) * 0.22)
      pose.rootY += hop * 0.06
      pose.eyeLookX = 0
      pose.eyeLookY = 0.1
      pose.earGlow = 1 + hop * 0.3
      pose.micGlow = 0.9
      break
    }

    case 'flex': {
      const up = smooth(since / 0.3)
      const pulse = Math.max(0, Math.sin(since * 7)) * up
      // Double biceps: upper arms out to the sides, forearms up, fists clenched.
      mirrorArms(pose, [1, -0.05 + up * 0.25, 0.08], [0.1 - pulse * 0.25, 1, 0.18], 1)
      pose.rootLean = -0.06 * up
      pose.rootY = pulse * 0.015
      pose.squash = pulse * 0.02
      pose.rootRotY = Math.sin(since * 1.6) * 0.18
      pose.headRotX = -0.08
      pose.headRotZ = Math.sin(since * 3.5) * 0.06
      pose.leftLegX = 0.14
      pose.rightLegX = -0.14
      pose.earGlow = 0.9 + pulse * 0.4
      break
    }

    case 'scan': {
      // Hand over the eyes like a visor, scanning the site left and right for hazards.
      const sweep = Math.sin(since * 1.9)
      pose.headRotY = sweep * 0.42
      pose.rootRotY = sweep * 0.14
      pose.headRotX = -0.04
      pose.rootLean = 0.05
      setLeftArm(pose, [0.62, 0.42, 0.62], [-0.62, 0.55, 0.45], 0.12)
      pose.leftWristZ = 0.35
      pose.leftWristX = -0.2
      pose.eyeLookX = sweep * 0.7
      pose.eyeLookY = -0.05
      pose.earGlow = 0.6 + Math.abs(sweep) * 0.3
      break
    }

    case 'kick': {
      // Guard up, chamber the knee, snap a kick to the side, recover.
      const chamberEnd = 0.32
      const kickEnd = 0.6
      const holdEnd = 0.95
      mirrorArms(pose, [0.45, -0.55, 0.6], [-0.15, 0.85, 0.5], 1)
      pose.rootRotZ = 0
      pose.rootX = 0
      pose.headRotY = -0.25
      if (since < chamberEnd) {
        const e = smooth(since / chamberEnd)
        pose.rightLegZ = 0.95 * e
        pose.rightKnee = 0.1 + 1.6 * e
        pose.leftKnee = 0.15 * e
        pose.rootRotY = 0.6 * e
        pose.rootY = 0
      } else if (since < kickEnd) {
        const e = smooth((since - chamberEnd) / (kickEnd - chamberEnd))
        pose.rightLegZ = 0.95 + 0.45 * e
        pose.rightKnee = 1.7 - 1.62 * e
        pose.rightFoot = -0.55 * e
        pose.leftKnee = 0.15
        pose.rootRotY = 0.6
        pose.rootLean = -0.06 - 0.14 * e
        pose.rootY = 0.03 * e
      } else if (since < holdEnd) {
        pose.rightLegZ = 1.4
        pose.rightKnee = 0.08
        pose.rightFoot = -0.55
        pose.leftKnee = 0.15
        pose.rootRotY = 0.6
        pose.rootLean = -0.2
        pose.rootY = 0.03
      } else {
        const e = 1 - smooth((since - holdEnd) / 0.35)
        pose.rightLegZ = 1.4 * e
        pose.rightKnee = 0.08 + Math.sin(Math.PI * (1 - e)) * 0.6
        pose.rootRotY = 0.6 * e
        pose.rootLean = -0.2 * e
      }
      pose.earGlow = 1.05
      pose.micGlow = 0.8
      break
    }

    case 'cartwheel': {
      const u = clamp01(since / 1.0)
      if (since < 1.0) {
        pose.stuntZ = -dir * Math.PI * 2 * (0.75 * u + 0.25 * easeInOut(u))
        pose.rootY = Math.sin(Math.PI * u) * 0.3
        mirrorArms(pose, [1, 0.38, 0], [1, 0.5, 0], 0.05)
        pose.leftLegX = 0.55
        pose.rightLegX = -0.55
        pose.leftLegY = -0.85
        pose.rightLegY = -0.85
        pose.leftKnee = 0.05
        pose.rightKnee = 0.05
      } else {
        // Ta-da!
        mirrorArms(pose, [0.55, 0.75, 0.2], [0.45, 0.9, 0.1], 0.05)
        pose.rootY = Math.abs(Math.sin((since - 1) * 6)) * 0.02
      }
      pose.rootRotY = 0
      pose.rootRotZ = 0
      pose.rootX = 0
      pose.headRotX = 0
      pose.headRotY = 0
      pose.headRotZ = 0
      pose.earGlow = 1
      pose.micGlow = 0.8
      break
    }

    case 'fly': {
      const takeoffEnd = 0.45
      const cruiseEnd = 2.05
      const landEnd = 2.8
      pose.rootRotY = 0
      pose.rootRotZ = 0
      pose.rootX = 0
      pose.tabletShow = 0
      if (since < takeoffEnd) {
        // Crouch, then spring up and tip forward into flight.
        const c = since < 0.2 ? smooth(since / 0.2) : 1 - smooth((since - 0.2) / 0.25)
        const e = smooth((since - 0.15) / 0.3)
        crouch(pose, c * 0.8)
        pose.rootY += e * e * 0.55
        pose.stuntX = 1.3 * e * e
        setLeftArm(pose, [0.3, -0.5 + e * 1.4, 0.3], [0.2, -0.3 + e * 1.3, 0.25], 1)
        setRightArm(pose, [-0.35, -0.9, -0.15 * e], [-0.25, -0.9, -0.2 * e], 0.7)
        pose.headRotX = -0.6 * e
      } else if (since < cruiseEnd) {
        // Superhero flight: lead fist forward, the other arm along the body, one knee bent.
        const u = (since - takeoffEnd) / (cruiseEnd - takeoffEnd)
        pose.rootY = 0.55 + Math.sin(u * Math.PI) * 0.22 + Math.sin(since * 6) * 0.03
        pose.stuntX = 1.3 + Math.sin(since * 5) * 0.05
        setLeftArm(pose, [0.15, 1, 0.12], [0.08, 1, 0.1], 1)
        setRightArm(pose, [-0.3, -1, -0.12], [-0.2, -1, -0.2], 0.6)
        pose.leftLegZ = -0.08
        pose.rightLegZ = -0.18
        pose.leftKnee = 0.12
        pose.rightKnee = 0.55
        pose.leftFoot = 0.35
        pose.rightFoot = 0.35
        pose.headRotX = -0.75
        pose.headRotZ = Math.sin(since * 2.4) * 0.05
      } else {
        // Swing upright, drop and stick the landing.
        const e = smooth((since - cruiseEnd) / (landEnd - cruiseEnd))
        pose.stuntX = 1.3 * (1 - smooth(e * 1.6))
        pose.rootY = 0.55 * (1 - e) * (1 - e)
        const settle = e > 0.72 ? Math.sin(((e - 0.72) / 0.28) * Math.PI) : 0
        crouch(pose, settle * 0.7)
        mirrorArms(pose, [0.9, 0.1, 0.2], [0.9, 0.25, 0.1], 0.2)
        pose.headRotX = -0.3 * (1 - e)
      }
      pose.earGlow = 1.1
      pose.micGlow = 0.9
      break
    }

    case 'bounce': {
      // Excited bouncing on the toes, hands up near the chest.
      const beat = since * 7.5
      const hop = Math.abs(Math.sin(beat))
      crouch(pose, (1 - hop) * 0.25)
      pose.rootY += hop * 0.07
      pose.squash = hop * 0.035 - (1 - hop) * 0.03
      mirrorArms(pose, [0.6, -0.55, 0.45], [0.2, 0.55 + hop * 0.2, 0.75], 0.3)
      pose.leftWristZ = Math.sin(beat) * 0.3
      pose.rightWristZ = -Math.sin(beat) * 0.3
      pose.headRotZ = Math.sin(beat * 0.5) * 0.1
      pose.headRotX = -0.08
      pose.rootRotY = Math.sin(beat * 0.25) * 0.1
      pose.earGlow = 1
      pose.micGlow = 0.8
      break
    }

    case 'stretch': {
      // Arms overhead, up on the toes, leaning side to side.
      const up = smooth(since / 0.4) * (1 - smooth((since - 2.0) / 0.4))
      const side = Math.sin(since * 2.6) * up
      mirrorArms(pose, [0.32, 1, 0.05], [0.12, 1, 0], 0.3)
      pose.rootRotZ = side * 0.16
      pose.headRotZ = side * 0.1
      pose.headRotX = -0.12 * up
      pose.rootY = up * 0.03
      pose.leftFoot = -0.2 * up
      pose.rightFoot = -0.2 * up
      pose.earGlow = 0.7
      break
    }

    case 'land': {
      const e = since < 0.1 ? smooth(since / 0.1) : 1 - smooth((since - 0.1) / 0.45)
      crouch(pose, e * 0.9)
      pose.squash = -0.1 * e
      mirrorArms(pose, [0.9, -0.15, 0.25], [0.9, 0.05, 0.2], 0.3)
      pose.headRotX = 0.1 * e
      pose.rootRotY = 0
      pose.rootRotZ = 0
      pose.earGlow = 1
      break
    }

    default:
      break
  }
  return pose
}
