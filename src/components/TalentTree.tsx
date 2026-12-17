import { talents12 } from '../data/talents12'
import { talentCost, trainTalent, update, useGame } from '../store/gameStore'
import { Currency } from './phase5Ui'

export function TalentTree() {
  const save = useGame()
  return (
    <div className="phase5-panel">
      <div className="gear-toolbar">
        <h3>Maradandó adottságok</h3>
        <Currency type="gold" amount={save.gold} />
      </div>
      <div className="gear-grid gear-grid-small">
        {talents12.map((talent, id) => {
          const level = save.talents[id],
            done = level >= talent.max,
            price = talentCost(save, id)
          return (
            <article className={'gear-tile' + (done ? ' gear-active' : '')} key={talent.name}>
              <small>ADOTTSÁG {id + 1}</small>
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
                disabled={done || save.gold < price}
                onClick={() =>
                  update((s) => {
                    trainTalent(s, id)
                  })
                }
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
