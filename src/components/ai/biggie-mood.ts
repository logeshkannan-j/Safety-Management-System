import { useSyncExternalStore } from 'react'

/** Named animation states for Biggie, shared by the chat, the roaming companion and the 3D model. */
export type BiggieMood =
  | 'idle' | 'blink' | 'wave' | 'walk' | 'talk' | 'listen' | 'think' | 'celebrate'
  | 'dance' | 'flip' | 'spin' | 'dizzy' | 'sleep' | 'surprised' | 'sad' | 'angry' | 'love'
  | 'confused' | 'alert' | 'shrug' | 'salute' | 'facepalm' | 'laugh' | 'point' | 'dangle'
  | 'run' | 'jump' | 'cheer' | 'flex' | 'scan' | 'kick' | 'cartwheel' | 'fly' | 'bounce' | 'stretch' | 'land'

/** Face expressions drawn on Biggie's visor. Every mood has a default; a caller can override it. */
export type BiggieExpression =
  | 'signature' | 'happy' | 'joy' | 'love' | 'star' | 'surprised' | 'sad' | 'angry' | 'confused'
  | 'thinking' | 'sleepy' | 'dizzy' | 'alert' | 'listening' | 'cool' | 'focused' | 'shy' | 'wink' | 'excited'

export const BIGGIE_MOODS: BiggieMood[] = [
  'idle', 'wave', 'talk', 'listen', 'think', 'celebrate', 'walk', 'blink',
  'dance', 'flip', 'spin', 'dizzy', 'sleep', 'surprised', 'sad', 'angry', 'love',
  'confused', 'alert', 'shrug', 'salute', 'facepalm', 'laugh', 'point', 'dangle',
  'run', 'jump', 'cheer', 'flex', 'scan', 'kick', 'cartwheel', 'fly', 'bounce', 'stretch', 'land',
]

export const BIGGIE_EXPRESSIONS: BiggieExpression[] = [
  'signature', 'happy', 'joy', 'love', 'star', 'surprised', 'sad', 'angry', 'confused',
  'thinking', 'sleepy', 'dizzy', 'alert', 'listening', 'cool', 'focused', 'shy', 'wink', 'excited',
]

/** One-shot stunts and how long they take (ms); everything else loops until the mood changes. */
export const BIGGIE_ACTION_MS: Partial<Record<BiggieMood, number>> = {
  wave: 2200, celebrate: 3000, dance: 4200, flip: 2600, spin: 3400, surprised: 1500, laugh: 2600,
  love: 3200, shrug: 2000, salute: 2200, facepalm: 2400, point: 2400, angry: 2600, sad: 3000, confused: 2600, alert: 2600,
  jump: 1300, cheer: 2400, flex: 2300, scan: 3200, kick: 1700, cartwheel: 1250, fly: 2800, stretch: 2400, land: 650,
}

/** The face that goes with each mood. Some stunts change face part-way (spin → dizzy, flip → star). */
export function expressionForMood(mood: BiggieMood, since: number): BiggieExpression {
  switch (mood) {
    case 'wave':
      return since < 0.5 ? 'happy' : since < 1.7 ? 'wink' : 'happy'
    case 'walk':
    case 'point':
      return 'happy'
    case 'run':
    case 'bounce':
    case 'fly':
      return 'excited'
    case 'jump':
      return since < 0.2 ? 'focused' : 'excited'
    case 'cheer':
      return 'joy'
    case 'flex':
      return since < 1.2 ? 'cool' : 'wink'
    case 'scan':
      return 'focused'
    case 'kick':
      return since < 0.62 ? 'focused' : 'excited'
    case 'cartwheel':
      return since < 1 ? 'joy' : 'star'
    case 'stretch':
      return since < 1.5 ? 'joy' : 'happy'
    case 'land':
      return since < 0.25 ? 'surprised' : 'excited'
    case 'listen':
      return 'listening'
    case 'think':
      return 'thinking'
    case 'celebrate':
      return 'star'
    case 'dance':
      return since % 4.2 < 2.1 ? 'cool' : 'joy'
    case 'flip':
      return since < 0.42 ? 'focused' : since < 1.4 ? 'joy' : 'star'
    case 'spin':
      return since < 1.7 ? 'joy' : 'dizzy'
    case 'dizzy':
      return 'dizzy'
    case 'sleep':
      return 'sleepy'
    case 'surprised':
      return 'surprised'
    case 'sad':
      return 'sad'
    case 'angry':
      return 'angry'
    case 'love':
      return 'love'
    case 'confused':
    case 'shrug':
      return 'confused'
    case 'alert':
      return 'alert'
    case 'salute':
      return 'happy'
    case 'facepalm':
      return 'shy'
    case 'laugh':
      return 'joy'
    case 'dangle':
      return since < 1.1 ? 'surprised' : 'joy'
    default:
      return 'signature'
  }
}

let baseMood: BiggieMood = 'idle'
let overrideMood: BiggieMood | null = null
let overrideUntil = 0
let overrideTimer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

function snapshot(): BiggieMood {
  if (overrideMood && Date.now() < overrideUntil) return overrideMood
  return baseMood
}

/** Set the resting mood that follows live chat state (typing, listening, voice output). */
export function setBiggieMood(mood: BiggieMood) {
  const before = snapshot()
  overrideMood = null
  overrideUntil = 0
  if (overrideTimer) {
    clearTimeout(overrideTimer)
    overrideTimer = null
  }
  baseMood = mood
  if (snapshot() !== before) notify()
}

/** Briefly show a reaction (a reply landing, a wave, a celebration) then return to the base mood. */
export function pulseBiggieMood(mood: BiggieMood, durationMs = BIGGIE_ACTION_MS[mood] ?? 1800) {
  const before = snapshot()
  overrideMood = mood
  overrideUntil = Date.now() + durationMs
  if (overrideTimer) clearTimeout(overrideTimer)
  overrideTimer = setTimeout(() => {
    overrideMood = null
    overrideUntil = 0
    overrideTimer = null
    notify()
  }, durationMs)
  if (snapshot() !== before) notify()
}

export function useBiggieMood(): BiggieMood {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    snapshot,
    () => 'idle',
  )
}
