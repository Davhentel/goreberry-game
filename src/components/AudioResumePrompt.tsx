import { useRef, useSyncExternalStore } from 'react'
import { Volume2 } from 'lucide-react'
import { audioSynth } from '../engine/AudioSynth'

const subscribe = (listener: () => void) => audioSynth.subscribeStatus(listener)
const suspended = () => audioSynth.needsResume

// Keep the fallback within the active dialog, rather than outside its focus
// trap. Before the first gesture no context is created and there is no prompt.
export function AudioResumePrompt({ floating = false }: { floating?: boolean }) {
  const needsResume = useSyncExternalStore(subscribe, suspended, () => false)
  const button = useRef<HTMLButtonElement>(null)
  if (!needsResume) return null
  return (
    <button
      ref={button}
      className={'audio-resume' + (floating ? ' audio-resume-floating' : '')}
      data-audio-silent
      onClick={async () => {
        const el = button.current
        const focus = el?.closest('[role="dialog"], [role="alertdialog"]')?.querySelector<HTMLElement>('h2[tabindex="-1"]')
          ?? document.querySelector<HTMLElement>('[data-fight-pause], .launch')
        await audioSynth.unlock(true)
        if (!audioSynth.needsResume && (!document.activeElement || document.activeElement === document.body))
          focus?.focus({ preventScroll: true })
      }}
    >
      <Volume2 size={16} aria-hidden="true" /> Hang folytatása
    </button>
  )
}
