import { expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Bio } from './Bio'
test('open: a labelled region with every paragraph, in order', () => {
  render(<Bio paragraphs={['One.', 'Two.', 'Three.']} open />)
  const r = screen.getByRole('region', { name: 'About me' })
  expect([...r.querySelectorAll('p')].map((x) => x.textContent)).toEqual([
    'One.',
    'Two.',
    'Three.',
  ])
})
test('closed: inert and out of the accessibility tree', () => {
  render(<Bio paragraphs={['One.']} open={false} />)
  expect(screen.queryByRole('region')).toBeNull()
})
