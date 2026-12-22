import { useId, useRef, useState } from 'react'
import { REVIVE_PRICE, type Room } from '../engine/Room'
import { useModalFocus } from './useModalFocus'
import { AudioResumePrompt } from './AudioResumePrompt'

export function ReviveModal({ room }: { room: Room }) {
  const title = useId(),
    description = useId()
  const modal = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [pending, setPending] = useState(false)
  useModalFocus(modal, heading)
  return (
    <div
      ref={modal}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={title}
      aria-describedby={description}
      aria-busy={pending}
      className="dialog revive-dialog"
    >
      <h2 ref={heading} id={title} tabIndex={-1}>
        VISSZATÉRÉS A HÚSDARÁLÓBA?
      </h2>
      <AudioResumePrompt />
      <p id={description}>
        {REVIVE_PRICE} Vérgyémántért 50% ÉP-vel és 2,5 mp sebezhetetlenséggel folytathatod (futamonként
        1×).
      </p>
      <div className="row">
        <button
          className="gold"
          disabled={pending}
          onClick={async () => {
            setPending(true)
            try {
              await room.payRevive()
            } finally {
              setPending(false)
            }
          }}
        >
          Újraéledés ({REVIVE_PRICE} Vérgyémánt)
        </button>
        <button
          disabled={pending}
          onClick={() => {
            setPending(true)
            room.acceptDeath()
          }}
        >
          Elfogadom a halált
        </button>
      </div>
      {pending && <p role="status">Mentés folyamatban…</p>}
    </div>
  )
}
