import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { installMockAmbient } from '../dev/mockAmbient'
import { App } from './App'

it('shows the live words on the notch while listening', () => {
  installMockAmbient()
  render(<App initial={{ phase: 'listening', heard: 'buy milk tomorrow', reply: '', level: 0.4 }} />)
  expect(screen.getByText('buy milk tomorrow')).toBeTruthy()
  expect(screen.getByText('Hearing you')).toBeTruthy()
})

it('reads the reply back on the notch', () => {
  installMockAmbient()
  render(<App initial={{ phase: 'result', heard: 'buy milk tomorrow', reply: 'Added “Buy milk”', level: 0 }} />)
  expect(screen.getByText('Added “Buy milk”')).toBeTruthy()
  expect(screen.getByText('Say another thing, or click to close')).toBeTruthy()
})
