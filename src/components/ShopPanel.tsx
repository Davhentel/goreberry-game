import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { items, ranks, rarity } from '../catalog'
import { audioSynth } from '../engine/AudioSynth'
import {
  buyDailyItem,
  chests,
  dailyBought,
  dailyOffers,
  dailyPrice,
  exchange,
  exchangeBlocker,
  openChest,
  update,
  useGame,
} from '../store/gameStore'
import { Currency, GearDetails } from './phase5Ui'
import { ChestArtwork } from '../graphics/ChestArtwork'

export function ShopPanel() {
  const save = useGame()
  const [last, setLast] = useState(-1)
  const [openedTier, setOpenedTier] = useState(-1)
  const [sequence, setSequence] = useState(0)
  const [notice, setNotice] = useState('')
  const [exchangeNotice, setExchangeNotice] = useState('')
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
    let result = -1
    if (
      !(await update((s) => {
        result = openChest(s, id)
      })) ||
      result < 0
    )
      return
    const tier = rarity(result)
    audioSynth.play(tier === 4 ? 'ultimatum' : tier === 3 ? 'legendary' : 'chest')
    opener.current = button
    setOpenedTier(id)
    setLast(result)
    setSequence((n) => n + 1)
    setNotice('A ládában ez lapult: ' + items[result] + ' (' + ranks[rarity(result)] + ').')
  }
  const buy = async (id: number) => {
    let ok = false
    const now = new Date()
    if (now.toDateString() !== date.toDateString()) setDate(now)
    const saved = await update((s) => {
      ok = buyDailyItem(s, id, now)
    })
    setNotice(
      saved && ok ? 'A táskába került: ' + items[id] + '.' : 'Az ajánlatot nem sikerült megvenni.',
    )
  }
  const convert = async (kind: number) => {
    let blocker: string | null = null
    const saved = await update((s) => {
      blocker = exchangeBlocker(s, kind)
      if (!blocker) exchange(s, kind)
    })
    setExchangeNotice(saved ? (blocker ?? 'Sikeres valutaváltás.') : 'A valutaváltás nem sikerült.')
  }
  return (
    <div className="phase5-panel">
      <div className="gear-toolbar">
        <h3>Vér-ládák</h3>
        <span>
          <Currency type="gold" amount={save.gold} /> <Currency type="gems" amount={save.gems} />{' '}
          <Currency type="shards" amount={save.shards} />
        </span>
      </div>
      <div className="gear-grid gear-grid-small gear-chest-grid">
        {chests.map((chest, i) => (
          <article className={`gear-tile rank${i * 2}${i === 2 ? ' gear-prism' : ''}`} key={chest.name}>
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
              className="gold"
              disabled={save[chest.currency] < chest.cost}
              onClick={(event) => open(i, event.currentTarget)}
            >
              <span className="gear-chest-action">Nyitás ·</span>
              <Currency type={chest.currency} amount={chest.cost} />
            </button>
          </article>
        ))}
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
            <small>A vér-láda zsákmánya</small>
            <GearDetails id={last} save={save} />
            <button
              onClick={() => {
                setLast(-1)
                opener.current?.focus()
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
          return (
            <article
              className={`gear-tile rank${rarity(id)}${rarity(id) === 4 ? ' gear-prism' : ''}`}
              key={id}
            >
              <GearDetails id={id} save={save} />
              <button disabled={bought || save.gold < price} onClick={() => buy(id)}>
                {bought ? (
                  'Megvásárolva'
                ) : (
                  <>
                    Vétel · <Currency type="gold" amount={price} />
                  </>
                )}
              </button>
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
                disabled={!!blocker}
                aria-describedby={blocker ? 'exchange-blocker-' + kind : undefined}
                onClick={() => convert(kind)}
              >
                {label}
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
