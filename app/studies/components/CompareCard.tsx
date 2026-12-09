import type { ReactNode } from 'react'

export interface ComparePane {
  label: string
  tag?: string
  tone?: 'css' | 'engine' | 'neutral'
  content: ReactNode
  status?: ReactNode
}

export interface CompareCardProps {
  title: string
  hint?: string
  action?: ReactNode
  left: ComparePane
  right: ComparePane
  children?: ReactNode
}

export function CompareCard({
  title,
  hint,
  action,
  left,
  right,
  children,
}: CompareCardProps) {
  return (
    <div className="study-compare-card" data-own-touch="true">
      <div className="study-compare-head">
        <span className="study-compare-title">{title}</span>
        {action}
      </div>
      {hint && <p className="study-compare-hint">{hint}</p>}
      <div className="study-compare-grid">
        {[
          { pane: left, fallback: 'css' as const },
          { pane: right, fallback: 'engine' as const },
        ].map(({ pane, fallback }) => (
          <div className="study-pane" key={pane.label}>
            <div className={`study-pane-label tone-${pane.tone ?? fallback}`}>
              <span>{pane.label}</span>
              {pane.tag && <span>{pane.tag}</span>}
            </div>
            {pane.content}
            {pane.status && (
              <div className="study-pane-status">{pane.status}</div>
            )}
          </div>
        ))}
      </div>
      {children}
    </div>
  )
}
