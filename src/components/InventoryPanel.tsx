import { useRef, useState } from 'react'
import { items, ranks, rarity, slot, slots } from '../catalog'
import { sets6 } from '../data/sets6'
import { matchesSearch } from '../data/search'
import { economy, equipItem, mergeItems, salvageItems, unequipItem, useGame } from '../store/gameStore'
import { economyNotice, type EconomyResult } from '../store/economyResult'
import { economyAudio } from '../engine/EconomyAudio'
import type { AudioCue } from '../engine/AudioSynth'
import { GearDetails } from './phase5Ui'

export function InventoryPanel() {
  const save = useGame()
  const [filter, setFilter] = useState(-1)
  const [rank, setRank] = useState(-1)
  const [order, setOrder] = useState('rarity')
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<'equip' | 'salvage' | 'merge'>('equip')
  const [selected, setSelected] = useState<number[]>([])
  const [notice, setNotice] = useState('')
  const pendingRef = useRef(false)
  const [pending, setPending] = useState(false)
  const run = async (
    fn: Parameters<typeof economy>[0],
    describe: (result: EconomyResult) => string,
    cue: AudioCue,
  ) => {
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setNotice('')
    try {
      const result = await economy(fn, save.profile)
      economyAudio(result, cue)
      setNotice(describe(result))
      return result
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }
  const equipmentAction = (id: number, takeOff: boolean) =>
    run(
      (s) => (takeOff ? unequipItem(s, slot(id), id) : equipItem(s, slot(id), id)),
      (result) =>
        result.saved && result.applied
          ? takeOff
            ? 'Tárgy levéve.'
            : 'Tárgy felszerelve.'
          : economyNotice(result),
      takeOff ? 'unequip' : 'equip',
    )
  const changeMode = (next: typeof mode) => {
    setSelected([])
    setNotice('')
    setMode(next)
  }
  const visible = save.bag
    .filter(
      (id) =>
        (filter < 0 || slot(id) === filter) &&
        (rank < 0 || rarity(id) === rank) &&
        matchesSearch(items[id], query),
    )
    .sort((a, b) =>
      order === 'name'
        ? items[a].localeCompare(items[b], 'hu')
        : order === 'level'
          ? save.upgrades[b] - save.upgrades[a] || rarity(b) - rarity(a)
          : rarity(b) - rarity(a) || a - b,
    )
  const removable = (id: number) => save.quantities[id] - Number(save.equipped.includes(id))
  const canSelect = (id: number) => {
    if (pending) return false
    if (mode === 'equip') return true
    if (mode === 'salvage') return removable(id) > 0
    return (
      selected.length < 3 &&
      rarity(id) < 4 &&
      (selected.length === 0 ||
        (slot(selected[0]) === slot(id) && rarity(selected[0]) === rarity(id))) &&
      selected.filter((item) => item === id).length < removable(id)
    )
  }
  const act = (id: number) => {
    if (pendingRef.current) return
    if (mode === 'equip') {
      void equipmentAction(id, save.equipped.includes(id))
      return
    }
    if (mode === 'salvage' && selected.includes(id)) {
      setSelected((value) => value.filter((item) => item !== id))
    } else if (canSelect(id)) setSelected((value) => [...value, id])
  }
  const bulk = async () => {
    if (
      pendingRef.current ||
      mode === 'equip' ||
      (mode === 'merge' ? selected.length !== 3 : !selected.length)
    )
      return
    const action = mode === 'merge' ? 'összeolvasztod' : 'szétszeded'
    if (
      !window.confirm(`Biztosan ${action} a kijelölt ${selected.length} tárgyat? Ez nem vonható vissza.`)
    )
      return
    const ids = [...selected]
    const result = await run(
      (s) => (mode === 'merge' ? mergeItems(s, ids) : salvageItems(s, ids)),
      (result) => {
        if (!result.saved || !result.applied) {
          if (result.saved && result.reason === 'wallet_cap') {
            return 'A teljes jóváírás nem fér be az 1 milliárdos plafon alá — a tárgy megmaradt.'
          }
          return economyNotice(result)
        }
        if (mode === 'merge') return 'Új tárgy: ' + items[result.itemId!]
        const gold = result.credited?.gold ?? 0
        const shards = result.credited?.shards ?? 0
        return `Szétszedve. ${gold.toLocaleString('hu-HU')} Aranyfog és ${shards.toLocaleString('hu-HU')} Lélekszilánk került a tárcádba.`
      },
      mode === 'merge' ? 'merge' : 'salvage',
    )
    if (result?.saved && result.applied) setSelected([])
  }
  return (
    <div className="phase5-panel gear-inventory">
      <div className="gear-head">
        <h3>Felszerelt tárgyak</h3>
      </div>
      <div className="gear-equipped">
        {slots.map((label, index) => {
          const id = save.equipped[index]
          return (
            <div key={label} className={'gear-slot rank' + (id >= 0 ? rarity(id) : 0)}>
              <small>{label}</small>
              {id < 0 ? (
                <span>Üres</span>
              ) : (
                <>
                  <GearDetails id={id} save={save} compact />
                  <button disabled={pending} onClick={() => void equipmentAction(id, true)}>
                    Levétel
                  </button>
                </>
              )}
            </div>
          )
        })}
      </div>
      <details className="gear-details">
        <summary>Szettbónuszok</summary>
        <div className="gear-grid gear-grid-small">
          {sets6.map((set) => {
            const count = save.equipped.filter((id) => set.pieces.includes(id)).length
            return (
              <article className={'gear-tile' + (count >= 2 ? ' gear-active' : '')} key={set.name}>
                <h3>
                  {set.name} · {count}/4
                </h3>
                <p>
                  <b>{count >= 2 ? '✓ ' : ''}2/4:</b> {set.two}
                </p>
                <p>
                  <b>{count >= 4 ? '✓ ' : ''}4/4:</b> {set.four}
                </p>
              </article>
            )
          })}
        </div>
      </details>
      <div className="gear-toolbar">
        <label>
          Típus{' '}
          <select value={filter} onChange={(e) => setFilter(+e.target.value)}>
            <option value={-1}>Összes</option>
            {slots.map((name, i) => (
              <option value={i} key={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ritkaság{' '}
          <select value={rank} onChange={(e) => setRank(+e.target.value)}>
            <option value={-1}>Összes</option>
            {ranks.map((name, i) => (
              <option value={i} key={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Rendezés{' '}
          <select value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="rarity">Ritkaság</option>
            <option value="name">Név</option>
            <option value="level">Erősítési szint</option>
          </select>
        </label>
        <label>
          Keresés <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <div className="gear-toolbar">
        {(
          [
            ['equip', 'Felszerelés'],
            ['salvage', 'Szétszedés'],
            ['merge', 'Összeolvasztás'],
          ] as const
        ).map(([value, name]) => (
          <button
            key={value}
            aria-pressed={mode === value}
            className={mode === value ? 'selected' : ''}
            disabled={pending}
            onClick={() => changeMode(value)}
          >
            {name}
          </button>
        ))}
      </div>
      {mode !== 'equip' && (
        <div className="gear-toolbar gear-actions">
          <span>
            {mode === 'merge'
              ? 'Három azonos típusú és ritkaságú tárgyból egy magasabb ritkaságú készül.'
              : 'A felszerelt tárgy utolsó példánya védett.'}
          </span>
          <strong>
            {selected.length}
            {mode === 'merge' && '/3'} kijelölve
          </strong>
          <button disabled={pending || !selected.length} onClick={() => setSelected([])}>
            Kijelölés törlése
          </button>
          <button
            className="gold"
            disabled={pending || (mode === 'merge' ? selected.length !== 3 : !selected.length)}
            onClick={bulk}
          >
            {mode === 'merge' ? 'Összeolvasztás' : 'Kijelöltek szétszedése'}
          </button>
          {mode === 'merge' && selected.length > 0 && (
            <div className="gear-aliases">
              {selected.map((id, i) => (
                <button
                  key={i}
                  aria-label={items[id] + ' kivétele'}
                  disabled={pending}
                  onClick={() => setSelected((value) => value.filter((_, n) => n !== i))}
                >
                  {items[id]} ×
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <p className="gear-notice" role="status">
        {notice}
      </p>
      {visible.length === 0 ? (
        <p>Nincs a szűrőknek megfelelő tárgy.</p>
      ) : (
        <div className="gear-grid">
          {visible.map((id) => {
            const active = save.equipped.includes(id)
            const count = selected.filter((item) => item === id).length
            return (
              <article
                className={`gear-tile rank${rarity(id)}${rarity(id) === 4 ? ' gear-prism' : ''}${count ? ' gear-active' : ''}`}
                key={id}
              >
                <GearDetails id={id} save={save} />
                <small>
                  {save.quantities[id]} példány{active ? ' · Felszerelve' : ''}
                  {count > 0 ? ' · ' + count + ' kijelölve' : ''}
                </small>
                <button
                  disabled={pending || (!canSelect(id) && !(mode === 'salvage' && count))}
                  onClick={() => act(id)}
                >
                  {mode === 'equip'
                    ? active
                      ? 'Levétel'
                      : 'Felszerelés'
                    : mode === 'salvage' && count
                      ? 'Kijelölés törlése'
                      : 'Kijelölés'}
                </button>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
