import { useState, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, Lock, Minus, Plus, Search, Trash2, X } from 'lucide-react'
import {
  asset,
  heroes,
  heroImage,
  items,
  slots,
  slot,
  ranks,
  rarity,
  enemies,
  skills,
  talents,
  worlds,
  worldIndex,
} from './catalog'
import {
  addItem,
  getState,
  parseSave,
  stats,
  update,
  useGame,
  write,
  type Cheats,
  type Settings,
} from './store/gameStore'
import { ItemIcon } from './graphics/IconRegistry'
import { effect, upgrades } from './engine/skills'

export const tabs = ['JÁTÉK', 'KARAKTER', 'TÁSKA', 'TALENT', 'KOVÁCS', 'BOLT', 'BONC-NAPLÓ', 'ADMIN']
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

export function Money({ currency, amount }: { currency: number; amount: number }) {
  return (
    <span className="money">
      <img
        alt={['Aranyfog', 'Vérgyémánt', 'Lélekszilánk'][currency]}
        src={asset('ui/' + ['tooth', 'gem', 'shard'][currency] + '.png')}
      />
      {amount.toLocaleString('hu-HU')}
    </span>
  )
}

function Characters() {
  const s = useGame()
  const [id, select] = useState(s.hero)
  const [view, turn] = useState(0)
  const h = heroes[id],
    owned = s.characters.includes(id)
  const choose = () =>
    update((g) => {
      if (!owned) {
        if (g.gold < 1000) return
        g.gold -= 1000
        g.characters.push(id)
      }
      g.hero = id
    })
  return (
    <div className="characters">
      <article className="card">
        <h3>{h.name}</h3>
        <div>{h.role}</div>
        <div className="turn">
          <button aria-label="Balra forgatás" onClick={() => turn((view + 3) % 4)}>
            <ChevronLeft />
          </button>
          <img
            alt={['Elölnézet', 'Oldalnézet', 'Hátulnézet', 'Akciópóz'][view]}
            src={heroImage(id, ['front', 'side', 'back', 'action'][view])}
          />
          <button aria-label="Jobbra forgatás" onClick={() => turn((view + 1) % 4)}>
            <ChevronRight />
          </button>
        </div>
        <p>
          {h.hp} ÉP · {h.attack} TÁM · {h.crit}% kritikus esély
        </p>
        <p>
          {h.rate.toLocaleString('hu-HU')} támadás/mp · {h.speed}% mozgás
        </p>
        <button className="gold" disabled={s.hero === id || (!owned && s.gold < 1000)} onClick={choose}>
          {s.hero === id ? (
            'Kiválasztva'
          ) : owned ? (
            'Kiválasztás'
          ) : (
            <>
              Feloldás <Money currency={0} amount={1000} />
            </>
          )}
        </button>
      </article>
      <div className="hero-list">
        {heroes.map((hero, i) => (
          <button
            key={i}
            className={id === i ? 'selected' : ''}
            onClick={() => {
              select(i)
              turn(0)
            }}
          >
            <img alt="" loading="lazy" src={heroImage(i)} />
            {hero.name}
            {!s.characters.includes(i) && <Lock size={15} />}
          </button>
        ))}
      </div>
    </div>
  )
}
function Inventory({ forge }: { forge: boolean }) {
  const s = useGame()
  const [filter, set] = useState(-1)
  const h = stats(s)
  return (
    <>
      <div className="row">
        <strong>
          {h.hp} ÉP · {h.attack} TÁM · {h.speed}% mozgás
        </strong>
        <select aria-label="Tárgytípus" value={filter} onChange={(e) => set(+e.target.value)}>
          <option value="-1">Minden tárgy</option>
          {slots.map((name, i) => (
            <option value={i} key={i}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid-list">
        {s.bag
          .filter((id) => filter === -1 || slot(id) === filter)
          .map((id) => {
            const index = slot(id),
              active = s.equipped[index] === id,
              cost = (s.upgrades[id] + 1) * 20
            return (
              <article className={'card rank' + rarity(id)} key={id}>
                <small>
                  {ranks[rarity(id)]} · {slots[index]}
                </small>
                <ItemIcon id={id} />
                <h3>
                  {items[id]} +{s.upgrades[id]}
                </h3>
                {forge ? (
                  <button
                    className="gold"
                    disabled={s.gold < cost || s.upgrades[id] >= 20}
                    onClick={() =>
                      update((g) => {
                        g.gold -= cost
                        g.upgrades[id]++
                      })
                    }
                  >
                    {s.upgrades[id] === 20 ? (
                      'Maximum'
                    ) : (
                      <>
                        Erősítés <Money currency={0} amount={cost} />
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    className={active ? 'selected' : ''}
                    onClick={() => update((g) => (g.equipped[index] = active ? -1 : id))}
                  >
                    {active ? 'Levétel' : 'FELSZERELÉS'}
                  </button>
                )}
              </article>
            )
          })}
      </div>
    </>
  )
}
function Talents() {
  const s = useGame()
  return (
    <div className="grid-list">
      {talents.map(([title, text], i) => (
        <article className="card" key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
          <button
            className="gold"
            disabled={!!s.talents[i] || s.gold < 200}
            onClick={() =>
              update((g) => {
                g.gold -= 200
                g.talents[i] = 1
              })
            }
          >
            {s.talents[i] ? (
              'Megtanulva'
            ) : (
              <>
                Tanulás <Money currency={0} amount={200} />
              </>
            )}
          </button>
        </article>
      ))}
    </div>
  )
}
function Shop() {
  const s = useGame()
  const day = Math.floor(Date.now() / 86400000)
  const offers = Array.from({ length: 6 }, (_, i) => (day * 7 + i * 37) % items.length)
  return (
    <>
      <div className="row">
        <h3>Napi ajánlatok</h3>
        <span>A meglévő tárgyak egy szintet erősödnek.</span>
      </div>
      <div className="grid-list">
        {offers.map((id) => {
          const cost = (rarity(id) + 1) * 50
          return (
            <article className="card" key={id}>
              <ItemIcon id={id} />
              <h3>{items[id]}</h3>
              <button
                className="gold"
                disabled={s.gold < cost || s.upgrades[id] >= 20}
                onClick={() =>
                  update((g) => {
                    g.gold -= cost
                    addItem(g, id)
                  })
                }
              >
                Vétel <Money currency={0} amount={cost} />
              </button>
            </article>
          )
        })}
      </div>
      <div className="row">
        <button
          disabled={s.gems < 5}
          onClick={() =>
            update((g) => {
              g.gems -= 5
              g.gold += 500
            })
          }
        >
          5 Vérgyémánt → 500 Aranyfog
        </button>
        <button
          disabled={s.shards < 10}
          onClick={() =>
            update((g) => {
              g.shards -= 10
              g.gems++
            })
          }
        >
          10 Lélekszilánk → 1 Vérgyémánt
        </button>
      </div>
    </>
  )
}
function Journal() {
  const s = useGame()
  return (
    <div className="grid-list">
      {[...enemies, ...worlds.map((w) => w[1])].map((name, i) => (
        <article key={i} className="card">
          <img
            loading="lazy"
            alt=""
            className={s.journal[i] ? '' : 'unseen'}
            src={asset(i < 32 ? 'enemies/' + (i + 1) + '.png' : 'bosses/' + (i - 31) + '.png')}
          />
          <h3>{name}</h3>
          <p>Legyőzve {s.journal[i]} alkalommal</p>
        </article>
      ))}
    </div>
  )
}
export function Section({ index }: { index: number }) {
  switch (index) {
    case 1:
      return <Characters />
    case 2:
    case 4:
      return <Inventory forge={index === 4} />
    case 3:
      return <Talents />
    case 5:
      return <Shop />
    case 6:
      return <Journal />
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
        {['Cuki', 'Brutális', 'Polgárpukkasztó Max'].map((name, i) => (
          <button key={i} onClick={() => set({ gore: i })} className={s.gore === i ? 'selected' : ''}>
            {name}
          </button>
        ))}
      </div>
      <div className="row">
        <h3>Irányítás</h3>
        <button className={!s.twin ? 'selected' : ''} onClick={() => set({ twin: false })}>
          Archero Automata
        </button>
        <button className={s.twin ? 'selected' : ''} onClick={() => set({ twin: true })}>
          Kétkaros
        </button>
      </div>
      <p>
        WASD, nyilak vagy bal kar a mozgáshoz.{' '}
        {s.twin ? 'Célozz az egérrel vagy a jobb karral.' : 'Állj meg az automata lövéshez.'} Szóköz a
        kitéréshez, Esc a szünethez.
      </p>
      <div className="row">
        <Switch label="Képernyőrázás" active={s.shake} click={() => set({ shake: !s.shake })} />
        <Switch label="Sebzésszámok" active={s.numbers} click={() => set({ numbers: !s.numbers })} />
        <Switch label="FPS" active={s.fps} click={() => set({ fps: !s.fps })} />
      </div>
      <div className="row">
        {(['music', 'sound'] as const).map((key) => (
          <label key={key}>
            {key === 'music' ? 'Zene' : 'Hanghatások'} {s[key]}%
            <input
              type="range"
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

export function Levels({ play }: { play: (level: number) => void }) {
  const s = useGame()
  const [chapter, set] = useState(Math.floor((s.level - 1) / 10))
  return (
    <div className="stack">
      <div className="row">
        <button aria-label="Előző fejezet" disabled={!chapter} onClick={() => set(chapter - 1)}>
          <ChevronLeft />
        </button>
        <h3>
          {chapter + 1}. fejezet · {worlds[chapter % 20][0]}
        </h3>
        <button
          aria-label="Következő fejezet"
          disabled={chapter === 49}
          onClick={() => set(chapter + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="levels">
        {Array.from({ length: 10 }, (_, i) => {
          const level = chapter * 10 + i + 1
          return (
            <button
              key={i}
              className={level === s.level ? 'selected' : ''}
              disabled={level > s.unlocked}
              onClick={() => play(level)}
            >
              {level > s.unlocked ? <Lock /> : <Icon id={i === 9 ? 3 : 0} />}
              {level}. szint
            </button>
          )
        })}
      </div>
      <p>
        Három hullám · Győzelemért 1 Vérgyémánt és {2 + s.talents[8]} Lélekszilánk. A legyőzött
        ellenfelek Aranyfogat hagynak hátra.
      </p>
    </div>
  )
}

export function Admin({
  cheats,
  setCheats,
  jump,
  grant,
}: {
  cheats: Cheats
  setCheats: (c: Cheats) => void
  jump: (i: number, boss?: boolean) => void
  grant: (id: number) => void
}) {
  const s = useGame()
  const [level, setLevel] = useState(String(s.level))
  const [type, category] = useState(0)
  const [search, query] = useState('')
  const [message, notify] = useState('')
  const [reset, confirmReset] = useState(0)
  const valid = Number.isInteger(+level) && +level > 0 && +level <= 500
  const names = type === 0 ? items : skills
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
              for (let i = 90; i < 100; i++) addItem(g, i)
            })
            notify('10 Ultimátum fegyver hozzáadva.')
          }}
        >
          +10 Ultimátum fegyver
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
        <button disabled={!valid} onClick={() => jump(Math.ceil(+level / 10) * 10, true)}>
          Főboss-szoba
        </button>
        <span>
          {valid ? worlds[worldIndex(+level)][0] : 'Adj meg egy egész számot 1 és 500 között.'}
        </span>
      </div>
      <div className="row">
        <Switch
          label="Isten mód"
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
      {type !== 0 && <p>A próbaszobában a név alatt látható harci bónuszt kapod meg.</p>}
      <div className="spawn">
        {names.map((name, id) => {
          if (
            (type === 1 && id >= 100) ||
            (type === 2 && id < 100) ||
            !name.toLocaleLowerCase('hu').includes(search.toLocaleLowerCase('hu'))
          )
            return null
          return (
            <button
              key={id}
              onClick={() => {
                if (!type) update((g) => addItem(g, id))
                else grant(id)
                notify('Hozzáadva · ' + name)
              }}
            >
              {type === 0 ? <ItemIcon id={id} /> : <Icon id={upgrades[effect(id)].icon} />}
              <span>
                {name}
                {type !== 0 && <small>{upgrades[effect(id)].description}</small>}
              </span>
              <Plus size={17} />
            </button>
          )
        })}
      </div>
      <p role="status">{message}</p>
      <button className="danger" onClick={() => confirmReset(1)}>
        ☢️ MINDEN TÖRLÉSE (TELJES RESET)
      </button>
      {reset > 0 && (
        <div className="veil">
          <div className="dialog" role="alertdialog" aria-modal="true">
            <Trash2 size={40} />
            <h2>{reset === 1 ? 'Minden mentést törölsz?' : 'Utolsó figyelmeztetés!'}</h2>
            <p>
              {reset === 1
                ? 'Elvesznek a valuták, karakterek, felszerelések és minden haladás.'
                : 'A böngésző ezen a webhelyen tárolt összes helyi adata végleg törlődik. A játék újraindul.'}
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
                    localStorage.clear()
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
