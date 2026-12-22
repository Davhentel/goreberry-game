import { useRef, useState } from 'react'
import { talents12 } from '../data/talents12'
import { economy, talentCost, trainTalent, useGame } from '../store/gameStore'
import { Currency } from './phase5Ui'
import { economyAudio } from '../engine/EconomyAudio'
import { economyNotice } from '../store/economyResult'
import { TalentEmblem } from '../graphics/SkillEmblem'

export function TalentTree() {
  const save = useGame()
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  async function train(id: number, level: number, price: number) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setNotice('')
    try {
      const outcome = await economy((s) => trainTalent(s, id, level, price), save.profile)
      economyAudio(outcome, 'levelup')
      setNotice(
        outcome.saved && outcome.applied ? talents12[id].name + ' fejlesztve.' : economyNotice(outcome),
      )
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  return (
    <div className="phase5-panel">
      <div className="gear-toolbar">
        <h3>Maradandó adottságok</h3>
        <Currency type="gold" amount={save.gold} />
      </div>
      <p className="gear-notice" role="status">
        {notice}
      </p>
      <div className="gear-grid gear-grid-small">
        {talents12.map((talent, id) => {
          const level = save.talents[id],
            done = level >= talent.max,
            price = talentCost(save, id)
          return (
            <article className={'gear-tile' + (done ? ' gear-active' : '')} key={talent.name}>
              <div className="gear-talent-mark">
                <TalentEmblem id={id} />
                <small>ADOTTSÁG {id + 1}</small>
              </div>
              <h3>{talent.name}</h3>
              <p>{talent.description}</p>
              <label className="gear-progress-label">
                Szint
                <progress max={talent.max} value={level} />
                <strong>
                  {level}/{talent.max}
                </strong>
              </label>
              <button
                className="gold"
                disabled={pending || done || save.gold < price}
                onClick={() => train(id, level, price)}
              >
                {done ? (
                  'Legmagasabb szint'
                ) : (
                  <>
                    Fejlesztés · <Currency type="gold" amount={price} />
                  </>
                )}
              </button>
            </article>
          )
        })}
      </div>
    </div>
  )
}
