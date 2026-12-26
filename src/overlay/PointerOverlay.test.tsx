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

it('draws an arrow at the control, not only a ring', () => {
  const { container } = render(<PointerOverlay target={target} />)
  expect(container.querySelector('[data-guide-arrow]')).not.toBeNull()
})

it('can circle or box a control', () => {
  const circled = render(<PointerOverlay target={{ ...target, shape: 'circle' }} />)
  expect(circled.container.querySelector('[data-guide-circle]')).not.toBeNull()
  const boxed = render(<PointerOverlay target={{ ...target, shape: 'box' }} />)
  expect(boxed.container.querySelector('[data-guide-box]')).not.toBeNull()
})

it('keeps several drawings on screen at once', () => {
  const { container } = render(
    <PointerOverlay
      targets={[
        { ...target, shape: 'circle' },
        { label: 'Save', frame: { x: 140, y: 80, width: 64, height: 24 }, shape: 'box' }
      ]}
    />
  )
  expect(container.querySelector('[data-guide-circle]')).not.toBeNull()
  expect(container.querySelector('[data-guide-box]')).not.toBeNull()
  expect(screen.getByText('Export')).toBeTruthy()
  expect(screen.getByText('Save')).toBeTruthy()
})

it('renders nothing when there is no target', () => {
  const { container } = render(<PointerOverlay target={null} />)
  expect(container.querySelector('[data-guide-pointer]')).toBeNull()
})
