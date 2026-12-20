import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { PointerOverlay } from './PointerOverlay'

const target = {
  label: 'Export',
  frame: { x: 40, y: 80, width: 72, height: 24 }
}

it('shows the control name and does not dispatch a click', () => {
  const { container } = render(<PointerOverlay target={target} />)
  expect(screen.getByRole('status').textContent).toBe('Export')
  const root = container.querySelector('[data-guide-pointer]')
  expect(root?.className).toMatch(/pointer-events-none/)
  expect(container.querySelector('button, a, [role="button"]')).toBeNull()
  fireEvent.click(screen.getByRole('status'))
})

it('renders nothing when there is no target', () => {
  const { container } = render(<PointerOverlay target={null} />)
  expect(container.querySelector('[data-guide-pointer]')).toBeNull()
})
