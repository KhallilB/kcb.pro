import { useState, type CSSProperties } from 'react'
import { Switch, RadioGroup, NumberField } from '@kb.ui/react'
import '@kb.ui/css/components/switch.css'
import '@kb.ui/css/components/radiogroup.css'
import '@kb.ui/css/components/numberfield.css'
import { FIELD } from '@app/eclipse/palette'

const accents = [
  { label: 'Vermilion', colour: FIELD.verm.bg },
  { label: 'Blue', colour: FIELD.ultra.bg },
  { label: 'Green', colour: FIELD.green.bg },
]

export function KbuiDemo() {
  const [dark, setDark] = useState(false)
  const [accent, setAccent] = useState<string>(FIELD.verm.bg)
  const [radius, setRadius] = useState<number | null>(6)
  const style = {
    '--demo-accent': accent,
    '--demo-radius': `${Math.min(12, Math.max(0, radius ?? 0))}px`,
  } as CSSProperties
  return (
    <div
      data-part="window"
      className="eclipse-demo demo-kbui"
      data-theme={dark ? 'dark' : 'light'}
      style={style}
    >
      <div className="demo-settings">
        <Switch label="Dark" checked={dark} onCheckedChange={setDark} />
        <RadioGroup label="Accent" value={accent} onValueChange={setAccent}>
          {accents.map(({ label, colour }) => (
            <RadioGroup.Item
              key={colour}
              value={colour}
              style={{ '--swatch': colour } as CSSProperties}
              aria-label={label}
            >
              {label}
            </RadioGroup.Item>
          ))}
        </RadioGroup>
        <NumberField
          label="Corners"
          min={0}
          max={12}
          step={2}
          value={radius}
          onValueChange={setRadius}
          decrementLabel="Smaller corners"
          incrementLabel="Larger corners"
        />
      </div>
    </div>
  )
}
