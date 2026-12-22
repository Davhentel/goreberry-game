import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { exactBalance } from '../data/currencyFormat'
import { Money } from '../Panels'
import './currencyPopover.css'

const currencyNames = ['Aranyfog', 'Vérgyémánt', 'Lélekszilánk']
const compactViewport =
  '(max-width: 840px), (max-height: 520px) and (orientation: landscape), (hover: none)'

/** Mouse users retain the direct shop shortcut; touch and keyboard can inspect exact balances. */
export function CurrencyBalanceBar({
  balances,
  page,
  openShop,
}: {
  balances: number[]
  page: number
  openShop: (source: HTMLElement) => void
}) {
  const [active, setActive] = useState<number | null>(null)
  const bar = useRef<HTMLDivElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const popup = useRef<HTMLDivElement>(null)
  const popoverId = useId()

  useEffect(() => {
    setActive(null)
  }, [page])
  useEffect(() => {
    if (active === null) return
    const closeOutside = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) setActive(null)
    }
    // The trigger and its popup are a single logical focus group. Other
    // currency buttons and the rest of the page count as outside focus.
    const closeOnFocusOutside = (event: FocusEvent) => {
      const target = event.target as Node | null
      if (!target || (!buttons.current[active]?.contains(target) && !popup.current?.contains(target)))
        setActive(null)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      setActive(null)
      buttons.current[active]?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', closeOutside, true)
    document.addEventListener('focusin', closeOnFocusOutside)
    window.addEventListener('keydown', closeOnEscape, true)
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true)
      document.removeEventListener('focusin', closeOnFocusOutside)
      window.removeEventListener('keydown', closeOnEscape, true)
    }
  }, [active])

  return (
    <div className="currencies" ref={bar}>
      {balances.map((n, i) => (
        <Fragment key={i}>
          <button
            ref={(el) => {
              buttons.current[i] = el
            }}
            data-panel-source={'currency-' + i}
            aria-expanded={active === i}
            aria-controls={active === i ? popoverId : undefined}
            onClick={(e) => {
              if (e.detail === 0 || window.matchMedia(compactViewport).matches) {
                e.currentTarget.focus({ preventScroll: true })
                setActive((current) => (current === i ? null : i))
              } else openShop(e.currentTarget)
            }}
          >
            <Money amount={n} currency={i} compact />
          </button>
          {active === i && (
            <div className="balance-popover" id={popoverId} ref={popup} aria-label="Pontos egyenleg">
              <div role="status" className="balance-popover-value">
                <span>{currencyNames[i]}</span>
                <strong>{exactBalance(n)}</strong>
              </div>
              <button
                onClick={() => {
                  const source = buttons.current[i]
                  setActive(null)
                  if (source) openShop(source)
                }}
              >
                Bolt megnyitása
              </button>
            </div>
          )}
        </Fragment>
      ))}
    </div>
  )
}
