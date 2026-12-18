import { createRoot } from 'react-dom/client'
import { RunSummaryModal } from '../src/components/RunSummaryModal'
import type { RunStats } from '../src/engine/RunStats'

export function mount(stats: RunStats) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  createRoot(host).render(<RunSummaryModal stats={stats} won onRetry={() => {}} onMenu={() => {}} />)
}
