/** Stock: what an untuned page ships. Platform: best HTML/CSS alone. Engine: our springs. */
export type LabMode = 'stock' | 'platform' | 'engine'

export const MODES: readonly { id: LabMode; label: string }[] = [
  { id: 'stock', label: 'Stock' },
  { id: 'platform', label: 'Best CSS' },
  { id: 'engine', label: 'Engine' },
]

export function parseMode(search: string): LabMode {
  const value = new URLSearchParams(search).get('mode')
  return MODES.some((m) => m.id === value) ? (value as LabMode) : 'engine'
}
