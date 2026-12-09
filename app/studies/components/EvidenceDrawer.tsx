import type { ReactNode } from 'react'

export function EvidenceDrawer({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <details className="study-evidence">
      <summary>{label}</summary>
      <div className="study-evidence-body">{children}</div>
    </details>
  )
}
