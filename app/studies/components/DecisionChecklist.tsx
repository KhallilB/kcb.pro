import { useState, type ReactNode } from 'react'

export interface ChecklistItem {
  id: string
  label: string
  need: string
}

export function DecisionChecklist({
  items,
  defaultVerdict,
  engineVerdict,
}: {
  items: readonly ChecklistItem[]
  defaultVerdict: ReactNode
  engineVerdict: (uniqueNeeds: string[], count: number) => ReactNode
}) {
  const [checked, setChecked] = useState<string[]>([])
  const toggle = (id: string) =>
    setChecked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )

  const selected = items.filter((item) => checked.includes(item.id))
  const uniqueNeeds = [...new Set(selected.map((item) => item.need))]

  return (
    <div className="study-compare-card" data-own-touch="true">
      <div className="study-checklist">
        {items.map((item) => (
          <label key={item.id}>
            <input
              type="checkbox"
              checked={checked.includes(item.id)}
              onChange={() => toggle(item.id)}
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
      <div
        role="status"
        className={`study-verdict ${selected.length ? 'tone-engine' : 'tone-css'}`}
      >
        {selected.length
          ? engineVerdict(uniqueNeeds, selected.length)
          : defaultVerdict}
      </div>
    </div>
  )
}
