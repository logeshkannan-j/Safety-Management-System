/**
 * Biggie's official colours, matched to the SENTRAVA reference artwork: a glossy yellow hard hat with the
 * black SENTRAVA mark, a pearl-white body with black joints and sleeves, a black visor with blue LED eyes,
 * a hi-vis yellow vest with reflective bands, white safety boots trimmed with yellow light, a yellow cape
 * and a black display platform ringed in yellow.
 */
export interface BiggiePalette {
  /** Torso, limbs and boots. */
  suit: number
  /** Head shell and gloves. */
  shell: number
  /** Hard hat and yellow trim. */
  gold: number
  /** Deeper yellow for the hat ridges and the cape lining. */
  amber: number
  vest: number
  /** Ball joints, collar and belt. */
  joint: number
  /** Upper-arm sleeves. */
  sleeve: number
  black: number
  /** Reflective vest bands. */
  silver: number
  boot: number
  /** Visor glass. */
  screen: number
  /** Glowing accents: headphone rings, boot and cuff trim, the platform ring. */
  led: number
  ledLight: number
  cape: number
  capeLining: number
}

export const BIGGIE_PALETTE: BiggiePalette = {
  suit: 0xf3f5f8,
  shell: 0xffffff,
  gold: 0xffc20e,
  amber: 0xf0a800,
  vest: 0xffd21c,
  joint: 0x15171c,
  sleeve: 0x1c1f26,
  black: 0x0b0c10,
  silver: 0xe4e9ef,
  boot: 0xf3f5f8,
  screen: 0x040507,
  led: 0xffae12,
  ledLight: 0xffe7a6,
  cape: 0xffc20e,
  capeLining: 0xe39a00,
}
