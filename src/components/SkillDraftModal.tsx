import { useId, useRef, type CSSProperties } from 'react'
import { useModalFocus } from './useModalFocus'
import { AudioResumePrompt } from './AudioResumePrompt'
import { Droplet, RefreshCw, Sparkles, Star } from 'lucide-react'
import { tierColors, tierNames } from '../data/skills100'
import { bloodPrice, cards, goldPrice, type Card, type SkillSystem } from '../engine/SkillSystem'
import type { Room } from '../engine/Room'
import { SkillIcon } from '../graphics/IconRegistry'
import { Money } from '../Panels'
import { useGame } from '../store/gameStore'

function artStyle(c: Card) {
  return { '--spark': tierColors[c.tier] } as CSSProperties
}

export function ActiveSkills({ skills }: { skills: SkillSystem }) {
  const active = cards.filter((c) => skills.level(c.id))
  if (!active.length) return null
  return (
    <details className="active-skills">
      <summary>Futam képességei · {active.length}</summary>
      {active.map((c) => (
        <div key={c.id} style={artStyle(c)}>
          <SkillIcon id={c.icon} skill={c.id} evolution={'parents' in c ? c.id : undefined} />
          <div>
            <strong>
              {c.name} · {skills.level(c.id)}/{c.max}
            </strong>
            <p>{c.describe(skills.level(c.id))}</p>
          </div>
        </div>
      ))}
    </details>
  )
}

export function SkillDraftModal({ room, hp }: { room: Room; hp: number }) {
  const { gold } = useGame()
  const skills = room.skills
  const cost = goldPrice(room.draftRoom)
  const blood = bloodPrice(hp)
  const titleId = useId()
  const modal = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useModalFocus(modal, heading, undefined, skills.rerolled)
  return (
    <div ref={modal} className="dialog draft" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <h2 id={titleId} tabIndex={-1} ref={heading}>
        <Sparkles />
        {room.draftTitle}
        <Sparkles />
      </h2>
      <AudioResumePrompt />
      <div className="choices" style={{ '--columns': skills.choices.length } as CSSProperties}>
        {skills.choices.map((c) => {
          const owned = skills.level(c.id)
          const next = owned + 1
          const evolution = 'parents' in c
          return (
            <button
              key={c.id}
              className={evolution ? 'evolution' : ''}
              style={artStyle(c)}
              disabled={room.isRerollPending}
              onClick={() => room.grant(c.id)}
            >
              <b className="rarity">{evolution ? 'EVOLÚCIÓ' : tierNames[c.tier]}</b>
              <div className="skill-art">
                <SkillIcon id={c.icon} skill={c.id} evolution={'parents' in c ? c.id : undefined} />
              </div>
              <h3>{c.name}</h3>
              <div className="steps">
                {evolution ? (
                  <>✦ Titkos páros ✦</>
                ) : (
                  <>
                    <b>
                      {owned > 0 ? owned + ' → ' : ''}
                      {next}. szint
                    </b>
                    {Array.from({ length: c.max }, (_, i) => (
                      <Star key={i} size={14} fill={i < next ? 'currentColor' : 'none'} />
                    ))}
                  </>
                )}
              </div>
              <span>{c.describe(next)}</span>
            </button>
          )
        })}
      </div>
      {skills.canReroll ? (
        <div className="row">
          <button disabled={room.isRerollPending || gold < cost} onClick={() => room.reroll(false)}>
            <RefreshCw size={17} />
            ÚJRASORSOLÁS <Money currency={0} amount={cost} />
          </button>
          <button disabled={room.isRerollPending || hp <= blood} onClick={() => room.reroll(true)}>
            <Droplet size={18} />
            Vér-újrasorsolás · −15% ÉP (−{blood})
          </button>
        </div>
      ) : (
        <p>{skills.rerolled ? 'Az újrasorsolást felhasználtad.' : 'Nincs másik sorsolható kártya.'}</p>
      )}
    </div>
  )
}
