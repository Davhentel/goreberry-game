import { useState, type CSSProperties } from 'react'
import {
  Axe,
  Bug,
  Flame,
  Hand,
  Moon,
  Rabbit,
  Skull,
  Check,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Footprints,
  Heart,
  Lock,
  Shield,
  ShieldHalf,
  Swords,
  Wind,
  Zap,
  Droplet,
  UnlockKeyhole,
} from 'lucide-react'
import { heroes, unlockPrice, views, viewLabels } from './data/characters'
import { asset, heroImage } from './catalog'
import { chooseHero, stats, useGame } from './store/gameStore'
import { fallbackImage } from './graphics/SpriteRenderer'

const theme = (id: number) => ({ '--aura': heroes[id].color }) as CSSProperties

export function HeroImage({ id, view = 0, alt = '' }: { id: number; view?: number; alt?: string }) {
  return (
    <img
      alt={alt}
      src={heroImage(id, views[view])}
      onError={(e) => {
        if (!e.currentTarget.src.startsWith('data:')) e.currentTarget.src = fallbackImage(id, view)
      }}
    />
  )
}
const symbols = {
  napalm: Flame,
  palm: Hand,
  totem: Skull,
  rage: Axe,
  dodge: Droplet,
  split: Crosshair,
  rabbits: Rabbit,
  beast: Moon,
  plague: Bug,
}
export function Characters() {
  const s = useGame()
  const [id, select] = useState(s.hero)
  const [view, turn] = useState(0)
  const [boosted, boost] = useState(false)
  const h = heroes[id],
    owned = s.characters.includes(id),
    equipped = s.hero === id
  const values = boosted ? stats(s, id) : h
  const Passive = symbols[h.power]
  const lines = [
    [Heart, 'ÉP', values.hp, '#ff7789'],
    [Swords, 'TÁM', values.attack, '#ffa34d'],
    [Crosshair, 'Kritikus esély', values.crit + '%', '#ffcb6e'],
    [Zap, 'Kritikus sebzés', values.critDamage + '%', '#e9a1f2'],
    [Wind, 'Támadási sebesség', values.rate.toLocaleString('hu-HU') + '×', '#8cdeff'],
    [Footprints, 'Mozgási sebesség', values.speed + '%', '#8de7cd'],
    [Shield, 'Páncél', values.armor + '%', '#b5bbff'],
    [ShieldHalf, 'Kitérés', values.evasion + '%', '#ade687'],
    [Droplet, 'Életelszívás', values.leech + '%', '#ff818e'],
  ] as const
  return (
    <div className="roster" style={theme(id)}>
      <div className="party">
        <h3>
          Csapatod{' '}
          <span>
            <UnlockKeyhole size={15} />
            {s.characters.length} / {heroes.length}
          </span>
        </h3>
        <div className="lineup">
          {heroes.map((hero, i) => (
            <button
              key={i}
              style={theme(i)}
              aria-pressed={i === id}
              aria-label={hero.name}
              onClick={() => {
                select(i)
                turn(0)
              }}
            >
              <HeroImage id={i} />
              <span>{hero.name}</span>
              {i === s.hero ? <Check className="worn" /> : !s.characters.includes(i) && <Lock />}
            </button>
          ))}
        </div>
      </div>
      <div className="spotlight">
        <div className="hero-name">
          <h3>{h.name}</h3>
          <span>{h.role}</span>
        </div>
        <div className="carousel">
          <i aria-hidden />
          <button aria-label="Balra forgatás" onClick={() => turn((view + 3) % 4)}>
            <ChevronLeft />
          </button>
          <HeroImage key={id + '-' + view} alt={viewLabels[view]} id={id} view={view} />
          <button aria-label="Jobbra forgatás" onClick={() => turn((view + 1) % 4)}>
            <ChevronRight />
          </button>
        </div>
        <div className="view-label">
          {viewLabels[view]}{' '}
          <span>
            {views.map((v, i) => (
              <i key={v} className={view === i ? 'current' : ''} />
            ))}
          </span>
        </div>
        <div className="recruit">
          {owned ? (
            <button className="gold" disabled={equipped} onClick={() => chooseHero(id)}>
              {equipped ? (
                <>
                  <Check size={18} />
                  Kiválasztva
                </>
              ) : (
                'Kiválasztás'
              )}
            </button>
          ) : (
            <>
              <span>Feloldás</span>
              {(['gold', 'gems'] as const).map((method) => (
                <button
                  key={method}
                  aria-label={`Feloldás ${unlockPrice[method]} ${method === 'gold' ? 'Aranyfogért' : 'Vérgyémántért'}`}
                  className={method === 'gold' ? 'gold' : 'gem-unlock'}
                  onClick={() => chooseHero(id, method)}
                  disabled={s[method] < unlockPrice[method]}
                >
                  <img
                    alt={method === 'gold' ? 'Aranyfog' : 'Vérgyémánt'}
                    src={asset(method === 'gold' ? 'ui/tooth.png' : 'ui/gem.png')}
                  />
                  {unlockPrice[method]}
                </button>
              ))}
            </>
          )}
        </div>
      </div>
      <div className="hero-details" key={id} tabIndex={0} aria-label="Karakteradatok">
        <div className="gift">
          <h3>
            <Passive />
            {h.skill}
          </h3>
          <p>{h.description}</p>
        </div>
        <div className="stat-tabs">
          <button aria-pressed={!boosted} onClick={() => boost(false)}>
            Alapértékek
          </button>
          <button
            title="Felszereléssel és talentekkel"
            aria-pressed={boosted}
            onClick={() => boost(true)}
          >
            Bónuszokkal
          </button>
        </div>
        <dl>
          {lines.map(([Symbol, title, value, color]) => (
            <div key={title}>
              <dt>
                <Symbol style={{ color }} />
                {title}
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
