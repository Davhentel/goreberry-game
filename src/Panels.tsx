import { Characters } from './Characters'
import { useState, type ReactNode } from 'react'
import { Check, Minus, Plus, Search, Trash2, X } from 'lucide-react'
import { asset, heroes, items, itemData, ranks, worlds, worldIndex } from './catalog'
import {
  addItem,
  clearSave,
  getState,
  parseSave,
  update,
  useGame,
  write,
  type Cheats,
  type Settings,
} from './store/gameStore'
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
  'ADMIN',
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
  return (
    <section className="panel" role="dialog" aria-label={title}>
      <header>
        {icon !== undefined && <Icon id={icon} />}
        <h2>{title}</h2>
        <button aria-label="Bezárás" className="square" onClick={close}>
          <X />
        </button>
      </header>
      <div className="scroll" key={title}>
        {children}
      </div>
    </section>
  )
}

const compactMoney = new Intl.NumberFormat('hu-HU', { notation: 'compact', maximumFractionDigits: 1 })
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
  const full = amount.toLocaleString('hu-HU')
  const shorten = compact && amount >= 1_000_000
  return (
    <span className="money" title={shorten ? full + ' ' + name : undefined}>
      <img alt={name} src={asset('ui/' + ['tooth', 'gem', 'shard'][currency] + '.png')} />
      {shorten ? (
        <>
          <span className="money-balance-full" aria-hidden="true">
            {full}
          </span>
          <span className="money-balance-compact" aria-hidden="true">
            {compactMoney.format(amount)}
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
  const set = (settings: Partial<Settings>) => update((g) => Object.assign(g.settings, settings))
  const [message, notify] = useState('')
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' }),
    )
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
      if (confirm('Felülírod a jelenlegi mentést a kiválasztott fájllal?')) {
        write(parsed)
        notify('Mentés betöltve.')
      }
    } catch {
      notify('Hibás mentés. A jelenlegi állás megmaradt.')
    }
  }
  return (
    <div className="stack">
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
        <Switch label="Képkockaszám (FPS)" active={s.fps} click={() => set({ fps: !s.fps })} />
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
        <button onClick={download}>JSON exportálása</button>
        {inFight ? (
          <span>Betöltés a táborban lehetséges.</span>
        ) : (
          <label className="button">
            JSON importálása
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
  const [reset, confirmReset] = useState(0)
  const [categoryFilter, setCategoryFilter] = useState(-1)
  const [selectedItem, setSelectedItem] = useState(-1)
  const itemMatches = itemData.filter(
    (i) =>
      (categoryFilter < 0 || (categoryFilter === 0 ? i.slot === 0 : i.slot > 0)) &&
      i.name.toLocaleLowerCase('hu').includes(search.toLocaleLowerCase('hu')),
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
            onClick={() => {
              update((g) => (g[key] = Math.min(1_000_000_000, g[key] + n)))
              notify(
                'Hozzáadva · ' +
                  getState()[key].toLocaleString('hu-HU') +
                  ' ' +
                  ['Aranyfog', 'Vérgyémánt', 'Lélekszilánk'][i],
              )
            }}
          >
            <Plus size={16} />
            <Money amount={n} currency={i} />
          </button>
        ))}
      </div>
      <div className="row">
        <button
          disabled={s.characters.length === 9}
          onClick={() => update((g) => (g.characters = heroes.map((_, i) => i)))}
        >
          {s.characters.length === 9 ? (
            <>
              <Check />9 karakter feloldva
            </>
          ) : (
            'Összes karakter feloldása'
          )}
        </button>
        <button disabled={s.unlocked === 500} onClick={() => update((g) => (g.unlocked = 500))}>
          {s.unlocked === 500 ? (
            <>
              <Check />
              500 pálya feloldva
            </>
          ) : (
            'Összes pálya feloldása'
          )}
        </button>
        <button
          onClick={() => {
            update((g) => {
              for (const i of itemData) if (i.slot === 0 && i.rarity === 4) addItem(g, i.id)
            })
            notify('11 Ultimátum fegyver hozzáadva.')
          }}
        >
          Mind a 11 Ultimátum Fegyver Hozzáadása
        </button>
        <button
          onClick={() => {
            update((g) => {
              for (const i of itemData) if (i.slot > 0 && i.rarity === 4) addItem(g, i.id)
            })
            notify('Mind a 20 Ultimátum felszerelés hozzáadva.')
          }}
        >
          Teljes Ultimátum Szett Hozzáadása
        </button>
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
            disabled={!grantItem}
            onClick={() => {
              if (!grantItem) return
              update((g) => addItem(g, grantItem.id))
              notify('Hozzáadva · ' + grantItem.name)
            }}
          >
            Hozzáadás a Táskához
          </button>
        </div>
      ) : (
        <div className="spawn">
          {names.map((name, id) => {
            if (
              (type === 1 && id >= 100) ||
              (type === 2 && id < 100) ||
              !name.toLocaleLowerCase('hu').includes(search.toLocaleLowerCase('hu'))
            )
              return null
            const c = type === 0 ? undefined : cards[id]
            const level = c ? skills.level(c.id) : 0
            const full = c && level === c.max
            return (
              <button
                key={id}
                disabled={full}
                onClick={() => {
                  if (!c) update((g) => addItem(g, id))
                  else if (!grant(c.id)) return
                  notify('Hozzáadva · ' + name + (c ? ' · ' + (level + 1) + '/' + c.max : ''))
                }}
              >
                {c ? <SkillIcon id={c.icon} /> : <ItemIcon id={id} />}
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
      <button className="danger" onClick={() => confirmReset(1)}>
        ☢️ MINDEN TÖRLÉSE
      </button>
      {reset > 0 && (
        <div className="veil">
          <div className="dialog" role="alertdialog" aria-modal="true">
            <Trash2 size={40} />
            <h2>{reset === 1 ? 'Minden mentést törölsz?' : 'Utolsó figyelmeztetés!'}</h2>
            <p>
              {reset === 1
                ? 'Elvesznek a valuták, karakterek, felszerelések és minden haladás.'
                : 'A Vérbogyó helyi mentése végleg törlődik, majd a játék újraindul.'}
            </p>
            <div className="row">
              <button autoFocus onClick={() => confirmReset(0)}>
                Mégse
              </button>
              <button
                key={reset}
                className="danger"
                onClick={() => {
                  if (reset === 1) confirmReset(2)
                  else {
                    clearSave()
                    location.reload()
                  }
                }}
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
