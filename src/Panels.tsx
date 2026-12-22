import { Characters } from './Characters'
import { compactBalance, compactBalanceAt, exactBalance } from './data/currencyFormat'
import { matchesSearch } from './data/search'
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useModalFocus } from './components/useModalFocus'
import { AudioResumePrompt } from './components/AudioResumePrompt'
import { audioSynth } from './engine/AudioSynth'
import { Check, Minus, Plus, Search, Trash2, X } from 'lucide-react'
import { asset, heroes, items, itemData, ranks, worlds, worldIndex } from './catalog'
import {
  addItem,
  clearSave,
  economy,
  grantCurrency,
  grantItems,
  MAX_CURRENCY,
  type Save,
  getSaveToken,
  exportSave,
  updateSettings,
  parseSave,
  useGame,
  write,
  type Cheats,
  type Settings,
} from './store/gameStore'
import {
  applied,
  rejected,
  economyNotice,
  type EconomyResult,
  type MutationResult,
} from './store/economyResult'
import { ItemIcon, SkillIcon } from './graphics/IconRegistry'
import { cards, type SkillSystem } from './engine/SkillSystem'
import { tierNames, tierColors } from './data/skills100'
import { InventoryPanel } from './components/InventoryPanel'
import { EnchantForge } from './components/EnchantForge'
import { ShopPanel } from './components/ShopPanel'
import { TalentTree } from './components/TalentTree'
import { BestiaryPanel } from './components/BestiaryPanel'

export const tabs = [
  'JÁTÉK',
  'KARAKTER',
  'TÁSKA',
  'ADOTTSÁGOK',
  'KÍNZÓ-KOVÁCS',
  'BOLT',
  'BONC-NAPLÓ',
  'KEZELŐPULT',
]
export function Icon({ id }: { id: number }) {
  return <img alt="" className="icon" src={asset('ui/tab-' + id + '.png')} />
}
export function Panel({
  title,
  close,
  children,
  icon,
}: {
  title: string
  close: () => void
  children: ReactNode
  icon?: number
}) {
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [title])
  return (
    <section className="panel" role="dialog" aria-labelledby={titleId}>
      <header>
        {icon !== undefined && <Icon id={icon} />}
        <h2 id={titleId} ref={heading} tabIndex={-1}>
          {title}
        </h2>
        <button aria-label="Bezárás" className="square" onClick={close}>
          <X />
        </button>
      </header>
      <div className="scroll" key={title}>
        <AudioResumePrompt />
        {children}
      </div>
    </section>
  )
}

export function Money({
  currency,
  amount,
  compact = false,
}: {
  currency: number
  amount: number
  compact?: boolean
}) {
  const name = ['Aranyfog', 'Vérgyémánt', 'Lélekszilánk'][currency]
  const full = exactBalance(amount)
  const shorten = compact && amount >= compactBalanceAt
  return (
    <span className="money" title={compact ? full + ' ' + name : undefined}>
      <img alt={name} src={asset('ui/' + ['tooth', 'gem', 'shard'][currency] + '.png')} />
      {shorten ? (
        <>
          <span className="money-balance-full" aria-hidden="true">
            {full}
          </span>
          <span className="money-balance-compact" aria-hidden="true">
            {compactBalance(amount)}
          </span>
          <span className="sr-only">{full}</span>
        </>
      ) : (
        full
      )}
    </span>
  )
}

export function Section({ index }: { index: number }) {
  switch (index) {
    case 1:
      return <Characters />
    case 2:
      return <InventoryPanel />
    case 4:
      return <EnchantForge />
    case 3:
      return <TalentTree />
    case 5:
      return <ShopPanel />
    case 6:
      return <BestiaryPanel />
  }
}

function Switch({ label, active, click }: { label: string; active: boolean; click: () => void }) {
  return (
    <button
      aria-label={label}
      role="switch"
      aria-checked={active}
      onClick={click}
      className={'switch ' + (active ? 'selected' : '')}
    >
      {label} <b>{active ? 'BE' : 'KI'}</b>
    </button>
  )
}

export function Preferences({ inFight }: { inFight: boolean }) {
  const s = useGame().settings
  const set = (settings: Partial<Settings>) => updateSettings(settings)
  const [message, notify] = useState('')
  function download() {
    const raw = exportSave()
    if (raw === null) return
    const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'verbogyo-mentes.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function upload(file: File) {
    try {
      if (file.size > 1000000) throw Error()
      const parsed = parseSave(await file.text())
      const expected = getSaveToken()
      if (confirm('Felülírod a jelenlegi mentést a kiválasztott fájllal?')) {
        if (await write(parsed, expected)) notify('Mentés betöltve.')
        else notify('A mentés betöltése nem sikerült. Próbáld újra.')
      }
    } catch {
      notify('Hibás mentés. A jelenlegi állás megmaradt.')
    }
  }
  return (
    <div className="stack preferences">
      <div className="row">
        <h3>Brutalitás</h3>
        {['Cuki', 'Brutális', 'Polgárpukkasztó'].map((name, i) => (
          <button key={i} onClick={() => set({ gore: i })} className={s.gore === i ? 'selected' : ''}>
            {name}
          </button>
        ))}
      </div>
      <div className="row">
        <h3>Irányítás</h3>
        <button className={!s.twin ? 'selected' : ''} onClick={() => set({ twin: false })}>
          Önműködő lövés
        </button>
        <button className={s.twin ? 'selected' : ''} onClick={() => set({ twin: true })}>
          Kétkaros
        </button>
      </div>
      <p>
        WASD, nyilak vagy bal kar a mozgáshoz.{' '}
        {s.twin ? 'Célozz az egérrel vagy a jobb karral.' : 'Állj meg, hogy a hős magától lőjön.'} Szóköz
        a kitéréshez, Esc a szünethez.
      </p>
      <div className="row">
        <Switch label="Képernyőrázás" active={s.shake} click={() => set({ shake: !s.shake })} />
        {s.shake && (
          <label>
            Képernyőrázás erőssége {s.shakeStrength}%
            <input
              type="range"
              aria-label="Képernyőrázás erőssége"
              min="0"
              max="100"
              value={s.shakeStrength}
              onChange={(e) => set({ shakeStrength: +e.target.value })}
            />
          </label>
        )}
        <Switch label="Sebzésszámok" active={s.numbers} click={() => set({ numbers: !s.numbers })} />
        <Switch label="Képkockaszám" active={s.fps} click={() => set({ fps: !s.fps })} />
      </div>
      <div className="row">
        <h3>Képfrissítési mód</h3>
        {([
          [60, '60 FPS (Ajánlott)'],
          [120, '120 FPS (Interpolált)'],
          [0, 'Korlátlan'],
        ] as const).map(([rate, name]) => (
          <button
            key={rate}
            aria-pressed={s.frameRate === rate}
            className={s.frameRate === rate ? 'selected' : ''}
            onClick={() => set({ frameRate: rate })}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="row">
        <h3>Grafikai felbontás</h3>
        {([
          [1, 'Magas (Natív)'],
          [0.8, 'Közepes (0,8×)'],
          [0.6, 'Takarékos (0,6×)'],
        ] as const).map(([scale, name]) => (
          <button
            key={scale}
            aria-pressed={s.renderScale === scale}
            className={s.renderScale === scale ? 'selected' : ''}
            onClick={() => set({ renderScale: scale })}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="row">
        {(['music', 'sound'] as const).map((key) => (
          <label key={key}>
            {key === 'music' ? 'Zene' : 'Hanghatások'} {s[key]}%
            <input
              type="range"
              aria-label={key === 'music' ? 'Zene hangereje' : 'Hanghatások hangereje'}
              min="0"
              max="100"
              value={s[key]}
              onChange={(e) => set({ [key]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="row">
        <Switch label="Némítás (Főhangerő)" active={s.muted} click={() => set({ muted: !s.muted })} />
        <button
          disabled={s.muted || s.sound === 0}
          data-audio-silent
          onClick={() => void audioSynth.unlock(true).then(() => audioSynth.play('click', 'magic', 0.45))}
        >
          Próbahang
        </button>
      </div>
      <div className="row">
        <button onClick={download}>Mentés letöltése</button>
        {inFight ? (
          <span>Betöltés a táborban lehetséges.</span>
        ) : (
          <label className="button">
            Mentés betöltése
            <input
              className="sr-only"
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void upload(f)
                e.target.value = ''
              }}
            />
          </label>
        )}
        <span role="status">{message}</span>
      </div>
    </div>
  )
}

export function Admin({
  cheats,
  setCheats,
  jump,
  skills,
  grant,
}: {
  cheats: Cheats
  setCheats: (c: Cheats) => void
  jump: (i: number) => void
  skills: SkillSystem
  grant: (id: number) => boolean
}) {
  const s = useGame()
  const [level, setLevel] = useState(String(s.level))
  const [type, category] = useState(0)
  const [search, query] = useState('')
  const [message, notify] = useState('')
  const [grantPending, setGrantPending] = useState(false)
  const grantBusy = useRef(false)
  async function transact(fn: (s: Save) => MutationResult, describe: (result: EconomyResult) => string) {
    if (grantBusy.current) return
    grantBusy.current = true
    setGrantPending(true)
    notify('')
    try {
      const result = await economy(fn, s.profile)
      notify(
        result.saved && result.applied
          ? describe(result)
          : result.saved && result.added !== undefined && result.rejected !== undefined
            ? economyNotice(result) + ' ' + describe(result)
            : economyNotice(result),
      )
    } finally {
      grantBusy.current = false
      setGrantPending(false)
    }
  }
  const [reset, confirmReset] = useState(0)
  const resetTrigger = useRef<HTMLButtonElement>(null)
  const resetModal = useRef<HTMLDivElement>(null)
  const cancelReset = useRef<HTMLButtonElement>(null)
  const resetTitle = useId()
  const resetToken = useRef<string | null>(null)
  const [resetPhase, setResetPhase] = useState<'idle' | 'waiting' | 'committing'>('idle')
  const resetRequest = useRef<{ controller: AbortController; committing: boolean } | null>(null)
  const resetMounted = useRef(true)
  const closeReset = () => {
    const request = resetRequest.current
    // The lock may already have been granted, before React renders the new state.
    if (request?.committing) return
    if (request) {
      resetRequest.current = null
      request.controller.abort()
    }
    setResetPhase('idle')
    confirmReset(0)
  }
  useLayoutEffect(() => {
    resetMounted.current = true
    return () => {
      resetMounted.current = false
      const request = resetRequest.current
      if (request && !request.committing) {
        resetRequest.current = null
        request.controller.abort()
      }
    }
  }, [])
  const wasReset = useRef(false)
  useModalFocus(resetModal, cancelReset, closeReset, reset)
  useLayoutEffect(() => {
    if (!reset && wasReset.current) resetTrigger.current?.focus({ preventScroll: true })
    wasReset.current = reset > 0
  }, [reset])
  useLayoutEffect(() => {
    if (resetPhase === 'waiting') cancelReset.current?.focus({ preventScroll: true })
    else if (resetPhase === 'committing') resetModal.current?.focus({ preventScroll: true })
  }, [resetPhase])
  async function confirmDeletion() {
    if (resetRequest.current) return
    if (reset === 1) {
      confirmReset(2)
      return
    }
    const request = { controller: new AbortController(), committing: false }
    resetRequest.current = request
    setResetPhase('waiting')
    let deleted = false
    try {
      deleted = await clearSave(resetToken.current, {
        signal: request.controller.signal,
        onCommit: () => {
          // From this point on, the synchronous storage transaction cannot be canceled.
          request.committing = true
          if (resetMounted.current) flushSync(() => setResetPhase('committing'))
        },
      })
    } finally {
      if (resetRequest.current === request) {
        resetRequest.current = null
        if (deleted && !request.controller.signal.aborted) {
          location.reload()
        } else if (resetMounted.current) {
          setResetPhase('idle')
          confirmReset(0)
        }
      }
    }
  }
  const [categoryFilter, setCategoryFilter] = useState(-1)
  const [selectedItem, setSelectedItem] = useState(-1)
  const itemMatches = itemData.filter(
    (i) =>
      (categoryFilter < 0 || (categoryFilter === 0 ? i.slot === 0 : i.slot > 0)) &&
      matchesSearch(i.name, search),
  )
  const grantItem = itemMatches.find((i) => i.id === selectedItem) ?? itemMatches[0]
  const valid = Number.isInteger(+level) && +level > 0 && +level <= 500
  const names = type === 0 ? items : cards.map((c) => c.name)
  const buttons: [keyof Pick<typeof s, 'gold' | 'shards' | 'gems'>, number, number][] = [
    ['gold', 10000, 0],
    ['gold', 1000000, 0],
    ['gems', 1000, 1],
    ['gems', 100000, 1],
    ['shards', 1000, 2],
  ]
  const change = (n: number) => setLevel(String(Math.min(500, Math.max(1, (+level || 0) + n))))
  return (
    <div className="stack">
      <div className="row">
        <h3>Valuták</h3>
        {buttons.map(([key, n, i]) => (
          <button
            key={key + n}
            disabled={grantPending || s[key] >= MAX_CURRENCY}
            onClick={() =>
              transact(
                (g) => grantCurrency(g, key, n),
                (result) =>
                  'Hozzáadva · ' +
                  (result.added ?? 0).toLocaleString('hu-HU') +
                  ' ' +
                  ['Aranyfog', 'Vérgyémánt', 'Lélekszilánk'][i] +
                  ' · Plafon miatt elutasítva: ' +
                  (result.rejected ?? 0).toLocaleString('hu-HU'),
              )
            }
          >
            <Plus size={16} />
            <Money amount={n} currency={i} />
          </button>
        ))}
      </div>
      {buttons.some(([key]) => s[key] >= MAX_CURRENCY) && (
        <p role="status">A célvaluta elérte a plafont.</p>
      )}
      <div className="row">
        <button
          disabled={grantPending || s.characters.length === 9}
          onClick={() =>
            transact(
              (g) => {
                const added = heroes.length - g.characters.length
                if (!added) return rejected('already_applied')
                g.characters = heroes.map((_, i) => i)
                return applied({ added })
              },
              (result) => result.added + ' karakter feloldva.',
            )
          }
        >
          {s.characters.length === 9 ? (
            <>
              <Check />9 karakter feloldva
            </>
          ) : (
            'Összes karakter feloldása'
          )}
        </button>
        <button
          disabled={grantPending || s.unlocked === 500}
          onClick={() =>
            transact(
              (g) => {
                const added = 500 - g.unlocked
                if (!added) return rejected('already_applied')
                g.unlocked = 500
                return applied({ added })
              },
              (result) => result.added + ' pálya feloldva.',
            )
          }
        >
          {s.unlocked === 500 ? (
            <>
              <Check />
              500 pálya feloldva
            </>
          ) : (
            'Összes pálya feloldása'
          )}
        </button>
        {[
          {
            label: 'Mind a 11 Ultimátum Fegyver Hozzáadása',
            group: 'Ultimátum fegyver',
            ids: itemData.filter((i) => i.slot === 0 && i.rarity === 4).map((i) => i.id),
          },
          {
            label: 'Teljes Ultimátum Szett Hozzáadása',
            group: 'Ultimátum felszerelés',
            ids: itemData.filter((i) => i.slot > 0 && i.rarity === 4).map((i) => i.id),
          },
        ].map(({ label, group, ids }) => {
          const full = ids.every((id) => s.quantities[id] >= 999)
          return (
            <button
              key={label}
              disabled={grantPending || full}
              title={full ? 'Tárgykészlet megtelt.' : undefined}
              onClick={() =>
                transact(
                  (g) => grantItems(g, ids),
                  (result) =>
                    result.added +
                    ' ' +
                    group +
                    ' hozzáadva. Plafon miatt elutasítva: ' +
                    (result.rejected ?? 0) +
                    ' db.',
                )
              }
            >
              {label}
              {full && <small> · Tárgykészlet megtelt</small>}
            </button>
          )
        })}
      </div>
      <div className="row">
        <h3>Pályaugró</h3>
        <div className="stepper">
          <button aria-label="Előző pálya" onClick={() => change(-1)}>
            <Minus />
          </button>
          <input
            aria-label="Pálya"
            type="number"
            min="1"
            max="500"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          />
          <button aria-label="Következő pálya" onClick={() => change(1)}>
            <Plus />
          </button>
        </div>
        <button className="gold" disabled={!valid} onClick={() => jump(+level)}>
          Ugrás
        </button>
        <button disabled={!valid} onClick={() => jump(Math.ceil(+level / 10) * 10)}>
          Főellenfél szobája
        </button>
        <span>
          {valid ? worlds[worldIndex(+level)][0] : 'Adj meg egy egész számot 1 és 500 között.'}
        </span>
      </div>
      <div className="row">
        <Switch
          label="Halhatatlanság"
          active={cheats.god}
          click={() => setCheats({ ...cheats, god: !cheats.god })}
        />
        <Switch
          label="Együtéses ölés"
          active={cheats.kill}
          click={() => setCheats({ ...cheats, kill: !cheats.kill })}
        />
        <strong>Sebesség</strong>
        {[1, 3, 10].map((speed) => (
          <button
            key={speed}
            onClick={() => setCheats({ ...cheats, speed })}
            className={cheats.speed === speed ? 'selected' : ''}
          >
            {speed}×
          </button>
        ))}
      </div>
      <div className="row">
        {['Tárgyak', 'Képességek', 'Evolúciók'].map((title, i) => (
          <button
            key={i}
            className={type === i ? 'selected' : ''}
            onClick={() => {
              category(i)
              query('')
            }}
          >
            {title}
          </button>
        ))}
        <label>
          <Search size={18} />
          <input
            placeholder="Keresés…"
            type="search"
            value={search}
            onChange={(e) => query(e.target.value)}
          />
        </label>
      </div>
      {type !== 0 && (
        <p>
          Képesség-generátor · {type === 1 ? '100 képesség' : '15 titkos evolúció'} · A kiválasztott
          hatás a futam végéig tart.
        </p>
      )}
      {type === 0 ? (
        <div className="row">
          <select
            aria-label="Tárgykategória"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(+e.target.value)}
          >
            <option value={-1}>Minden tárgy</option>
            <option value={0}>104 fegyver</option>
            <option value={1}>100 felszerelés</option>
          </select>
          <select
            aria-label="Behívható tárgy"
            value={grantItem?.id ?? -1}
            onChange={(e) => setSelectedItem(+e.target.value)}
          >
            {!grantItem && <option value={-1}>Nincs találat</option>}
            {itemMatches.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} · {ranks[i.rarity]}
              </option>
            ))}
          </select>
          <button
            disabled={grantPending || !grantItem || s.quantities[grantItem.id] >= 999}
            onClick={() => {
              if (grantItem)
                void transact(
                  (g) => addItem(g, grantItem.id),
                  (result) =>
                    'Hozzáadva · ' +
                    grantItem.name +
                    ' (' +
                    result.added +
                    ' db) · Plafon miatt elutasítva: ' +
                    (result.rejected ?? 0) +
                    ' db',
                )
            }}
          >
            Hozzáadás a Táskához
          </button>
          {grantItem && s.quantities[grantItem.id] >= 999 && (
            <small role="status">Tárgykészlet megtelt (999/999).</small>
          )}
        </div>
      ) : (
        <div className="spawn">
          {names.map((name, id) => {
            if ((type === 1 && id >= 100) || (type === 2 && id < 100) || !matchesSearch(name, search))
              return null
            const c = type === 0 ? undefined : cards[id]
            const level = c ? skills.level(c.id) : 0
            const full = c && level === c.max
            return (
              <button
                key={id}
                disabled={grantPending || full}
                onClick={() => {
                  if (c && grant(c.id)) notify('Hozzáadva · ' + name + ' · ' + (level + 1) + '/' + c.max)
                }}
              >
                {c ? (
                  <SkillIcon id={c.icon} skill={c.id} evolution={'parents' in c ? c.id : undefined} />
                ) : (
                  <ItemIcon id={id} />
                )}
                <span>
                  {name}
                  {c && (
                    <>
                      <small style={{ color: tierColors[c.tier] }}>
                        {tierNames[c.tier]} · {level}/{c.max} {full ? '· Maximum' : ''}
                      </small>
                      <small>{c.describe(Math.min(level + 1, c.max))}</small>
                      {'parents' in c && (
                        <small>{c.parents.map((n) => cards[n - 1].name).join(' + ')}</small>
                      )}
                    </>
                  )}
                </span>
                <Plus size={17} />
              </button>
            )
          })}
        </div>
      )}
      <p role="status">{message}</p>
      <button
        ref={resetTrigger}
        className="danger"
        onClick={() => {
          resetToken.current = getSaveToken()
          confirmReset(1)
        }}
      >
        ☢️ MINDEN TÖRLÉSE
      </button>
      {reset > 0 && (
        <div className="veil">
          <div
            ref={resetModal}
            className="dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={resetTitle}
            tabIndex={-1}
          >
            <Trash2 size={40} />
            <h2 id={resetTitle}>{reset === 1 ? 'Minden mentést törölsz?' : 'Utolsó figyelmeztetés!'}</h2>
            <p>
              {reset === 1
                ? 'Elvesznek a valuták, karakterek, felszerelések és minden haladás.'
                : 'A Vérbogyó helyi mentése végleg törlődik, majd a játék újraindul.'}
            </p>
            {resetPhase !== 'idle' && (
              <p role="status">
                {resetPhase === 'waiting'
                  ? 'A mentési zárra várakozás – a törlés még megszakítható.'
                  : 'Törlés folyamatban...'}
              </p>
            )}
            <div className="row">
              <button ref={cancelReset} onClick={closeReset} disabled={resetPhase === 'committing'}>
                Mégse
              </button>
              <button
                key={reset}
                className="danger"
                disabled={resetPhase !== 'idle'}
                onClick={confirmDeletion}
              >
                {reset === 1 ? 'Folytatás' : 'Végleges törlés'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
