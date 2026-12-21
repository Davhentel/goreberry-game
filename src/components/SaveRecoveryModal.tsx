import { useEffect, useRef, useState } from 'react'
import { useModalFocus } from './useModalFocus'
import {
  dismissSaveMessage,
  exportRecoveryPackage,
  recoverCopy,
  recoverFresh,
  useSaveStatus,
} from '../store/gameStore'

function download(name: string, raw: string) {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function SaveRecoveryModal() {
  const status = useSaveStatus()
  const dialog = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  useModalFocus(dialog, heading, undefined, status.blocked, 100)
  useEffect(() => {
    if (status.blocked || !status.message) return
    const timer = setTimeout(dismissSaveMessage, 6000)
    return () => clearTimeout(timer)
  }, [status.message, status.blocked])
  if (status.blocked) {
    const recover = async (operation: () => Promise<boolean>) => {
      if (running.current) return
      running.current = true
      setBusy(true)
      try {
        if (await operation()) location.reload()
      } finally {
        running.current = false
        setBusy(false)
      }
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
          <div className="stack" aria-label="Mentési példányok">
            {status.copies.map((copy) => (
              <div key={copy.source}>
                <strong>{copy.source === 'primary' ? 'Aktív mentés' : 'Védett mentés'}</strong>
                <p>
                  {copy.raw === null ? 'Hiányzik' : copy.valid ? 'Érvényes' : 'Sérült'}
                  {copy.rev === null ? '' : ' · Revízió: ' + copy.rev}
                  {' · ' + copy.reason}
                </p>
                {copy.raw !== null && (
                  <div className="row">
                    <button
                      onClick={() =>
                        download(
                          'verbogyo-' +
                            (copy.source === 'primary' ? 'aktiv' : 'vedett') +
                            '-mentes.json',
                          copy.raw!,
                        )
                      }
                    >
                      Nyers {copy.source === 'primary' ? 'aktív' : 'védett'} példány exportálása
                    </button>
                    {copy.valid && (
                      <button
                        className="gold"
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(
                              'Biztosan ezt az ép példányt állítod helyre? A korábbi nyers példányok a helyreállítási csomagban megmaradnak.',
                            )
                          )
                            void recover(() => recoverCopy(copy.source, copy.raw!))
                        }}
                      >
                        Ép {copy.source === 'primary' ? 'aktív' : 'védett'} mentés helyreállítása
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="row">
            <button
              disabled={status.raw === null}
              onClick={() => download('verbogyo-nyers-mentes.json', status.raw!)}
            >
              Nyers mentés exportálása (JSON)
            </button>
            <button
              onClick={() => download('verbogyo-helyreallitasi-csomag.json', exportRecoveryPackage())}
            >
              Teljes helyreállítási csomag exportálása (JSON)
            </button>
            <button
              className="danger"
              disabled={busy || !status.copies.length}
              onClick={() => {
                if (
                  window.confirm(
                    'Biztosan új tiszta profilt indítasz? A két eredeti nyers mentési példány megőrzését előbb ellenőrizzük.',
                  )
                )
                  void recover(() => recoverFresh(status.raw))
              }}
            >
              Új tiszta profil indítása (jóváhagyva)
            </button>
          </div>
          {busy && <p role="status">Helyreállítás folyamatban...</p>}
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
