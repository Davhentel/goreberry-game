import { useState } from 'react'
import { items, ranks, rarity, slot, slots } from '../catalog'
import { sets6 } from '../data/sets6'
import { equipItem, mergeItems, salvageItems, update, useGame } from '../store/gameStore'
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
        items[id].toLocaleLowerCase('hu').includes(query.trim().toLocaleLowerCase('hu')),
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
    if (mode === 'equip') {
      update((g) => {
        equipItem(g, id)
      })
      return
    }
    if (mode === 'salvage' && selected.includes(id)) {
      setSelected((value) => value.filter((item) => item !== id))
    } else if (canSelect(id)) setSelected((value) => [...value, id])
  }
  const bulk = async () => {
    if (mode === 'equip' || (mode === 'merge' ? selected.length !== 3 : !selected.length)) return
    const action = mode === 'merge' ? 'összeolvasztod' : 'szétszeded'
    if (
      !window.confirm(`Biztosan ${action} a kijelölt ${selected.length} tárgyat? Ez nem vonható vissza.`)
    )
      return
    let result = -1
    let salvaged = false
    const saved = await update((g) => {
      if (mode === 'merge') result = mergeItems(g, selected)
      else salvaged = salvageItems(g, selected)
    })
    if (!saved) return
    setNotice(
      result >= 0
        ? 'Új tárgy: ' + items[result]
        : salvaged
          ? 'Szétszedve. Az Aranyfog és a Lélekszilánk a tárcádba került.'
          : 'A művelet nem hajtható végre ezekkel a tárgyakkal.',
    )
    setSelected([])
  }
  return (
    <div className="phase5-panel">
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
                  <button
                    onClick={() =>
                      update((g) => {
                        equipItem(g, id)
                      })
                    }
                  >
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
          <button disabled={!selected.length} onClick={() => setSelected([])}>
            Kijelölés törlése
          </button>
          <button
            className="gold"
            disabled={mode === 'merge' ? selected.length !== 3 : !selected.length}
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
                  disabled={!canSelect(id) && !(mode === 'salvage' && count)}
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
