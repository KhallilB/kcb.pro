export type FieldColour = 'ultra' | 'verm' | 'gold' | 'bone' | 'green' | 'lilac'
export const INK = '#111114'
export const BONE = '#F4F0E8'
const ultra = '#1F2DCB'

export const FIELD = {
  ultra: { bg: ultra, mark: BONE, text: BONE },
  verm: { bg: '#F24E2A', mark: BONE, text: INK },
  gold: { bg: '#F8BE1E', mark: ultra, text: INK },
  bone: { bg: BONE, mark: ultra, text: INK },
  green: { bg: '#0C7A56', mark: BONE, text: BONE },
  lilac: { bg: '#B195EE', mark: ultra, text: INK },
} satisfies Record<FieldColour, { bg: string; mark: string; text: string }>

export const ORDER: Record<1 | 2 | 3 | 4 | 5 | 6, FieldColour[]> = {
  1: ['ultra'],
  2: ['ultra', 'verm'],
  3: ['gold', 'verm', 'ultra'],
  4: ['gold', 'verm', 'bone', 'ultra'],
  5: ['ultra', 'gold', 'green', 'bone', 'verm'],
  6: ['ultra', 'gold', 'verm', 'bone', 'green', 'lilac'],
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return r * 0.2126 + g * 0.7152 + b * 0.0722
}

export function contrast(a: string, b: string): number {
  const first = luminance(a),
    second = luminance(b)
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
}
