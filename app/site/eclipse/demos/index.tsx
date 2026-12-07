import type { DemoId, MarkId } from '@app/portfolio/domain/types'
import { MARKS } from '@app/eclipse/marks'
import { Icon } from '../Icon'
import { WaveboardDemo } from './WaveboardDemo'
import { KbuiDemo } from './KbuiDemo'
import './demos.css'

export function Demo({ id, mark }: { id: DemoId; mark: MarkId }) {
  if (id === 'waveboard') return <WaveboardDemo />
  if (id === 'kbui') return <KbuiDemo />
  return (
    <div data-part="window" className="eclipse-demo demo-mark">
      <svg viewBox="0 0 520 380" aria-hidden="true">
        <Icon def={MARKS[mark]} pose={1} />
      </svg>
    </div>
  )
}
