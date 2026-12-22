import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { items, ranks, rarity } from '../catalog'
import { economyAudio } from '../engine/EconomyAudio'
import {
  buyDailyItem,
  chests,
  chestInventoryFull,
  dailyBought,
  dailyOffers,
  dailyPrice,
  exchange,
  exchangeBlocker,
  openChest,
  economy,
  useGame,
} from '../store/gameStore'
import { economyNotice, rejected, type MutationResult } from '../store/economyResult'
import type { Save } from '../store/gameStore'
import { Currency, GearDetails } from './phase5Ui'
import { ChestArtwork } from '../graphics/ChestArtwork'

export function ShopPanel() {
  const save = useGame()
  const [last, setLast] = useState(-1)
  const [openedTier, setOpenedTier] = useState(-1)
  const [sequence, setSequence] = useState(0)
  const [notice, setNotice] = useState('')
  const [exchangeNotice, setExchangeNotice] = useState('')
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  function clearReveal() {
    setLast(-1)
    setOpenedTier(-1)
    opener.current = null
  }
  async function run(fn: (s: Save) => MutationResult) {
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setNotice('')
    setExchangeNotice('')
    clearReveal()
    try {
      return await economy(fn, save.profile)
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }
  const reveal = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (last < 0) return
    reveal.current?.focus({ preventScroll: true })
    reveal.current?.scrollIntoView({ block: 'start', inline: 'nearest' })
  }, [last, sequence])
  const [date, setDate] = useState(() => new Date())
  useEffect(() => {
    const next = new Date(date)
    next.setHours(24, 0, 0, 0)
    const timer = window.setTimeout(
      () => setDate(new Date()),
      Math.max(100, next.getTime() - Date.now()),
    )
    const refresh = () => {
      const now = new Date()
      if (now.toDateString() !== date.toDateString()) setDate(now)
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [date])
  const open = async (id: number, button: HTMLButtonElement) => {
    const result = await run((s) => openChest(s, id))
    if (!result) return
    if (!result.saved || !result.applied || result.itemId === undefined) {
      if (!result.saved || !result.applied) economyAudio(result, 'chest')
      setNotice(economyNotice(result))
      return
    }
    const item = result.itemId
    const tier = rarity(item)
    economyAudio(result, tier === 4 ? 'ultimatum' : tier === 3 ? 'legendary' : 'chest')
    opener.current = button
    setOpenedTier(id)
    setLast(item)
    setSequence((n) => n + 1)
    setNotice('A ládában ez lapult: ' + items[item] + ' (' + ranks[tier] + ').')
  }
  const buy = async (id: number) => {
    const viewedDay = date.toDateString()
    const result = await run((s) => {
      const now = new Date()
      if (now.toDateString() !== viewedDay) return rejected('stale_price')
      return buyDailyItem(s, id, now)
    })
    if (new Date().toDateString() !== viewedDay) setDate(new Date())
    if (result) {
      economyAudio(result, 'purchase')
      setNotice(
        result.saved && result.applied ? 'A táskába került: ' + items[id] + '.' : economyNotice(result),
      )
    }
  }
  const convert = async (kind: number) => {
    const result = await run((s) => exchange(s, kind))
    if (result) {
      economyAudio(result, 'exchange')
      setExchangeNotice(result.saved && result.applied ? 'Sikeres valutaváltás.' : economyNotice(result))
    }
  }
  return (
    <div className="phase5-panel gear-shop">
      <div className="gear-toolbar">
        <h3>Vér-ládák</h3>
        <span>
          <Currency type="gold" amount={save.gold} /> <Currency type="gems" amount={save.gems} />{' '}
          <Currency type="shards" amount={save.shards} />
        </span>
      </div>
      <div className="gear-grid gear-grid-small gear-chest-grid">
        {chests.map((chest, i) => {
          const full = chestInventoryFull(save, i)
          return (
            <article
              className={`gear-tile rank${i * 2}${i === 2 ? ' gear-prism' : ''}`}
              key={chest.name}
            >
              <ChestArtwork tier={i} open={last >= 0 && i === openedTier} />
              <h3>{chest.name}</h3>
              <label className="gear-progress-label">
                <span className="gear-progress-copy">Garantált zsákmány számlálója</span>
                <progress max={chest.limit} value={save.pity[i]} />
                <strong>
                  {save.pity[i]}/{chest.limit}
                </strong>
              </label>
              {save.pity[i] >= chest.limit - 1 && <b>A következő nyitás garantált!</b>}
              <button
                className="gold gear-price-button"
                disabled={pending || full || save[chest.currency] < chest.cost}
                aria-describedby={full ? 'chest-full-' + i : undefined}
                onClick={(event) => open(i, event.currentTarget)}
              >
                <span className="gear-chest-action">Nyitás ·</span>
                <Currency type={chest.currency} amount={chest.cost} />
              </button>
              {full && (
                <small id={'chest-full-' + i} className="gear-notice">
                  Tárgykészlet megtelt.
                </small>
              )}
            </article>
          )
        })}
      </div>
      {last >= 0 && (
        <div
          className="gear-reveal"
          key={sequence}
          ref={reveal}
          tabIndex={-1}
          aria-label="A vér-láda zsákmánya"
        >
          <article className={'gear-tile rank' + rarity(last)}>
            <ChestArtwork tier={openedTier} open />
            <small className="gear-reveal-caption">A vér-láda zsákmánya</small>
            <GearDetails id={last} save={save} />
            <button
              className="gear-reveal-keep gold"
              onClick={() => {
                const button = opener.current
                clearReveal()
                button?.focus()
              }}
            >
              Elrakás
            </button>
          </article>
        </div>
      )}
      <p className="gear-notice" role="status">
        {notice}
      </p>
      <div className="gear-head">
        <h3>Napi ajánlatok</h3>
        <span>Hat új tárgy naponta.</span>
      </div>
      <div className="gear-grid">
        {dailyOffers(date).map((id) => {
          const bought = dailyBought(save, id, date)
          const price = dailyPrice(id)
          const full = save.quantities[id] >= 999
          return (
            <article
              className={`gear-tile rank${rarity(id)}${rarity(id) === 4 ? ' gear-prism' : ''}`}
              key={id}
            >
              <GearDetails id={id} save={save} />
              <button
                className="gear-price-button"
                disabled={pending || bought || full || save.gold < price}
                aria-describedby={full ? 'daily-full-' + id : undefined}
                onClick={() => buy(id)}
              >
                {bought ? (
                  'Megvásárolva'
                ) : (
                  <>
                    <span className="gear-chest-action">Vétel ·</span>
                    <Currency type="gold" amount={price} />
                  </>
                )}
              </button>
              {full && (
                <small id={'daily-full-' + id} className="gear-notice">
                  Tárgykészlet megtelt.
                </small>
              )}
            </article>
          )
        })}
      </div>
      <div className="gear-toolbar">
        <h3>Valutaváltó</h3>
        {['5 Vérgyémánt → 500 Aranyfog', '10 Lélekszilánk → 1 Vérgyémánt'].map((label, kind) => {
          const blocker = exchangeBlocker(save, kind)
          return (
            <div className="gear-exchange" key={kind}>
              <button
                className="gear-exchange-button"
                disabled={pending || !!blocker}
                aria-describedby={blocker ? 'exchange-blocker-' + kind : undefined}
                onClick={() => convert(kind)}
              >
                <span>{label.split(' → ')[0]}</span>
                {' '}
                <span>→ {label.split(' → ')[1]}</span>
              </button>
              {blocker && (
                <small id={'exchange-blocker-' + kind} className="gear-notice">
                  {blocker}
                </small>
              )}
            </div>
          )
        })}
        <p className="gear-notice" role="status">
          {exchangeNotice}
        </p>
      </div>
    </div>
  )
}
