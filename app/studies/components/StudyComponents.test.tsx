import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CompareCard } from './CompareCard'
import { DecisionChecklist } from './DecisionChecklist'
import { EvidenceDrawer } from './EvidenceDrawer'
import { RunDataTable } from './RunDataTable'

describe('study framework components', () => {
  it('CompareCard renders title, hint, and both side-by-side panes', () => {
    render(
      <CompareCard
        title="Press comparison"
        hint="Hold and slide."
        left={{ label: 'Pure CSS', tag: 'Still tap', content: <div>Left</div> }}
        right={{
          label: 'My Engine',
          tag: '70 px reach',
          content: <div>Right</div>,
        }}
      />
    )
    expect(screen.getByText('Press comparison')).toBeInTheDocument()
    expect(screen.getByText('Pure CSS')).toBeInTheDocument()
    expect(screen.getByText('My Engine')).toBeInTheDocument()
    expect(screen.getByText('Left')).toBeInTheDocument()
    expect(screen.getByText('Right')).toBeInTheDocument()
  })

  it('EvidenceDrawer renders collapsed details with summary and body', () => {
    const { container } = render(
      <EvidenceDrawer label="Trace evidence">
        <p>Sample trace note</p>
      </EvidenceDrawer>
    )
    const details = container.querySelector('details')
    expect(details).not.toBeNull()
    expect(details?.open).toBe(false)
    expect(screen.getByText('Trace evidence')).toBeInTheDocument()
  })

  it('DecisionChecklist updates recommendation when requirements are checked', () => {
    render(
      <DecisionChecklist
        items={[
          { id: 'velocity', label: 'Coast from flick speed', need: 'release velocity' },
          { id: 'scrub', label: 'Pull to dismiss', need: 'interruptible springs' },
        ]}
        defaultVerdict="Stick with Pure CSS."
        engineVerdict={(needs) => `Use My Engine: ${needs.join(', ')}.`}
      />
    )
    expect(screen.getByRole('status')).toHaveTextContent('Stick with Pure CSS.')
    fireEvent.click(screen.getByLabelText('Coast from flick speed'))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Use My Engine: release velocity.'
    )
    fireEvent.click(screen.getByLabelText('Pull to dismiss'))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Use My Engine: release velocity, interruptible springs.'
    )
  })

  it('RunDataTable switches platform datasets cleanly', () => {
    render(
      <RunDataTable
        title="Run results"
        sets={[
          {
            id: 'android',
            label: 'Chrome Android',
            meta: 'Android meta',
            rows: [
              {
                id: 'a1',
                gesture: 'Throw',
                build: 'My Engine',
                control: 'Yes',
                controlOk: true,
                outcome: 'Top left',
                repeated: 'Yes',
              },
            ],
          },
          {
            id: 'ios',
            label: 'iOS Safari',
            meta: 'iOS meta',
            rows: [
              {
                id: 'i1',
                gesture: 'Throw',
                build: 'Pure CSS',
                control: 'Yes',
                controlOk: true,
                outcome: 'Bottom left',
                repeated: 'Yes',
              },
            ],
          },
        ]}
      />
    )
    expect(screen.getByText('Top left')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'iOS Safari' }))
    expect(screen.getByText('Bottom left')).toBeInTheDocument()
  })
})
