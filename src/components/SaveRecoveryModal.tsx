import { useEffect, useRef } from 'react'
import { useModalFocus } from './useModalFocus'
import { dismissSaveMessage, recoverFresh, useSaveStatus } from '../store/gameStore'

export function SaveRecoveryModal() {
  const status = useSaveStatus()
  const dialog = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useModalFocus(dialog, heading, undefined, status.blocked)
  useEffect(() => {
    if (status.blocked || !status.message) return
    const timer = setTimeout(dismissSaveMessage, 6000)
    return () => clearTimeout(timer)
  }, [status.message, status.blocked])
  if (status.blocked) {
    const exportRaw = () => {
      if (status.raw === null) return
      const url = URL.createObjectURL(new Blob([status.raw], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'verbogyo-nyers-mentes.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
    return (
      <div className="veil" style={{ zIndex: 10000 }}>
        <div
          ref={dialog}
          className="dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="save-recovery-title"
          tabIndex={-1}
        >
          <h2 id="save-recovery-title" ref={heading} tabIndex={-1}>
            Mentés helyreállítása
          </h2>
          <p>{status.reason}</p>
          {status.message && <p role="status">{status.message}</p>}
          <div className="row">
            <button disabled={status.raw === null} onClick={exportRaw}>
              Nyers mentés exportálása (JSON)
            </button>
            <button
              className="danger"
              disabled={status.raw === null}
              onClick={async () => {
                if (
                  status.raw !== null &&
                  window.confirm(
                    'Biztosan új tiszta profilt indítasz? Az eredeti mentés a karanténban megmarad.',
                  )
                ) {
                  if (await recoverFresh(status.raw)) location.reload()
                }
              }}
            >
              Új tiszta profil indítása (jóváhagyva)
            </button>
          </div>
        </div>
      </div>
    )
  }
  return status.message ? (
    <div
      role="status"
      className="gear-notice"
      style={{
        position: 'fixed',
        top: 8,
        left: '50%',
        transform: 'translateX(-50%)',
        maxWidth: '90vw',
        pointerEvents: 'none',
        zIndex: 10000,
        background: '#25151f',
        padding: 8,
        color: '#fff',
      }}
    >
      {status.message}
    </div>
  ) : null
}
