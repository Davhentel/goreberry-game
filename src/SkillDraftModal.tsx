import { useState } from 'react'
import { RefreshCw, Droplet } from 'lucide-react'
import { skills } from './catalog'
import { useGame, update } from './store/gameStore'
import { effect, roll, upgrades } from './engine/skills'
import { Icon, Money } from './Panels'
export function SkillDraftModal({
  choose,
  sacrifice,
  hp,
}: {
  choose: (id: number) => void
  sacrifice: () => void
  hp: number
}) {
  const [choices, set] = useState(roll)
  const [used, mark] = useState(false)
  const s = useGame()
  const cost = s.level * 100
  function reroll(blood: boolean) {
    if (used) return
    if (blood) sacrifice()
    else update((g) => (g.gold -= cost))
    const next = upgrades.map((u) => u.id).filter((id) => !choices.includes(id))
    set(next)
    mark(true)
  }
  return (
    <div className="dialog draft" role="dialog" aria-label="Képességválasztás">
      <h2>Válassz képességet!</h2>
      <div className="choices">
        {choices.map((id) => {
          const u = upgrades[effect(id)]
          return (
            <button key={id} onClick={() => choose(id)}>
              <Icon id={u.icon} />
              <h3>{skills[id]}</h3>
              <span>{u.description}</span>
            </button>
          )
        })}
      </div>
      {!used ? (
        <div className="row">
          <button disabled={s.gold < cost} onClick={() => reroll(false)}>
            <RefreshCw size={17} />
            ÚJRASORSOLÁS <Money currency={0} amount={cost} />
          </button>
          <button disabled={hp <= 1} onClick={() => reroll(true)}>
            <Droplet size={18} />
            Vér-újrasorsolás (−15% ÉP)
          </button>
        </div>
      ) : (
        <p>Az újrasorsolást felhasználtad.</p>
      )}
    </div>
  )
}
