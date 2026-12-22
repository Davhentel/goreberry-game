import { useRef, useState } from 'react'
import { items, ranks, rarity } from '../catalog'
import {
  affixNames,
  curseCost,
  curseNames,
  applyCurse,
  lockAffix,
  lockCost,
  rerollCost,
  rerollAffixes,
  unlockAffix,
  economy,
  upgradeCost,
  upgradeItem,
  useGame,
} from '../store/gameStore'
import { Currency, GearDetails } from './phase5Ui'
import { economyAudio } from '../engine/EconomyAudio'
import type { AudioCue } from '../engine/AudioSynth'
import { economyNotice } from '../store/economyResult'

const curseHelp = [
  'A vérző találatokból életerőt nyerhetsz vissza.',
  'A találatok tüzet gyújtanak az ellenfeleken.',
  'A találatok elektromos sebzést idéznek elő.',
  'A célpontokat maró sav fertőzi meg.',
  'A találatok megdermesztik és lassítják az ellenfelet.',
]

export function EnchantForge() {
  const save = useGame()
  const [picked, setPicked] = useState(-1)
  const [curse, setCurse] = useState(0)
  const [notice, setNotice] = useState('')
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const id = save.bag.includes(picked) ? picked : save.bag[0]
  if (id === undefined) return <p>A táskában nincs kovácsolható tárgy.</p>
  const run = async (fn: Parameters<typeof economy>[0], message: string, cue: AudioCue) => {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setNotice('')
    try {
      const outcome = await economy(fn, save.profile)
      economyAudio(outcome, cue)
      setNotice(outcome.saved && outcome.applied ? message : economyNotice(outcome))
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  return (
    <div className="phase5-panel">
      <div className="gear-toolbar">
        <label>
          Tárgy kiválasztása{' '}
          <select
            value={id}
            disabled={pending}
            onChange={(e) => {
              setPicked(+e.target.value)
              setNotice('')
            }}
          >
            {save.bag.map((n) => (
              <option value={n} key={n}>
                {items[n]} · {ranks[rarity(n)]}
              </option>
            ))}
          </select>
        </label>
        <span>
          <Currency type="gold" amount={save.gold} /> <Currency type="shards" amount={save.shards} />{' '}
          <Currency type="gems" amount={save.gems} />
        </span>
      </div>
      <div className="gear-grid gear-grid-small">
        <article className={`gear-tile rank${rarity(id)}${rarity(id) === 4 ? ' gear-prism' : ''}`}>
          <GearDetails id={id} save={save} />
          <p>
            Erősítési szint: <b>+{save.upgrades[id]}/20</b>
          </p>
          <p>
            {save.upgrades[id] > 10
              ? 'A tárgy izzik, és felszerelve a karakteren is látszik.'
              : '+10 fölött a tárgy és a karakter izzani kezd.'}
          </p>
          <button
            className="gold"
            disabled={pending || save.upgrades[id] >= 20 || save.gold < upgradeCost(save, id)}
            onClick={() =>
              run(
                (s) => upgradeItem(s, id, save.upgrades[id], upgradeCost(save, id)),
                'A tárgy erősebb lett.',
                'forge',
              )
            }
          >
            {save.upgrades[id] >= 20 ? (
              'Legmagasabb szint'
            ) : (
              <>
                Erősítés +{save.upgrades[id] + 1} ·{' '}
                <Currency type="gold" amount={upgradeCost(save, id)} />
              </>
            )}
          </button>
        </article>
        <article className="gear-tile">
          <h3>Átok-ráolvasás</h3>
          <p>Aktív átok: {curseNames[save.curses[id]] ?? 'Nincs'}</p>
          <label>
            Átok{' '}
            <select value={curse} disabled={pending} onChange={(e) => setCurse(+e.target.value)}>
              {curseNames.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p>{curseHelp[curse]}</p>
          <button
            disabled={pending || save.shards < curseCost || save.curses[id] === curse}
            onClick={() =>
              run(
                (s) => applyCurse(s, id, curse, save.upgrades[id], curseCost, save.curses[id]),
                'Átok rávésve: ' + curseNames[curse],
                'curse',
              )
            }
          >
            Ráolvasás · <Currency type="shards" amount={curseCost} />
          </button>
        </article>
        <article className="gear-tile">
          <h3>Mellékstatisztikák</h3>
          {save.affixes[id].length === 0 ? (
            <p>Ennek a tárgynak nincs mellékstatisztikája.</p>
          ) : (
            <>
              <div className="gear-affixes">
                {save.affixes[id].map((stat, index) => {
                  const locked = save.locks[id] === index
                  return (
                    <button
                      aria-pressed={locked}
                      className={locked ? 'selected' : ''}
                      disabled={pending || (!locked && save.gems < lockCost)}
                      key={index}
                      onClick={() =>
                        run(
                          (s) =>
                            locked
                              ? unlockAffix(s, id, index, stat)
                              : lockAffix(s, id, index, stat, lockCost),
                          locked ? 'Zárolás feloldva.' : 'Mellékstatisztika zárolva.',
                          'lock',
                        )
                      }
                    >
                      {affixNames[stat]} · {locked ? 'Zárolva — feloldás' : 'Zárolás'}
                      {!locked && (
                        <>
                          {' '}
                          · <Currency type="gems" amount={lockCost} />
                        </>
                      )}
                    </button>
                  )
                })}
              </div>
              <p>Egy zárolt érték érintetlen marad újrasorsoláskor.</p>
              <button
                disabled={
                  pending ||
                  save.shards < rerollCost ||
                  (save.affixes[id].length === 1 && save.locks[id] >= 0)
                }
                onClick={() =>
                  run(
                    (s) =>
                      rerollAffixes(
                        s,
                        id,
                        save.upgrades[id],
                        rerollCost,
                        save.affixes[id],
                        save.locks[id],
                      ),
                    'A nem zárolt mellékstatisztikák megváltoztak.',
                    'reroll',
                  )
                }
              >
                Újrasorsolás · <Currency type="shards" amount={rerollCost} />
              </button>
            </>
          )}
        </article>
      </div>
      <p className="gear-notice" role="status">
        {notice}
      </p>
    </div>
  )
}
