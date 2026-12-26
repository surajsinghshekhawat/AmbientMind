import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { GuidePointer } from '@shared/axFrames'
import { PointerOverlay } from './PointerOverlay'
import '../app.css'

function asMarks(target: GuidePointer | GuidePointer[] | null): GuidePointer[] {
  if (!target) return []
  return Array.isArray(target) ? target : [target]
}

function App() {
  const [marks, setMarks] = useState<GuidePointer[]>([])
  useEffect(() => window.ambient.onGuidePointer((target) => setMarks(asMarks(target))), [])
  return <PointerOverlay targets={marks} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
