import { useEffect, useRef, useState, type CSSProperties } from 'react'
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
import { asset, heroImage, heroThumbnail, isWebpAsset } from './catalog'
import { MenuArtwork } from './components/MenuArtwork'
import { sets6 } from './data/sets6'
import { formatStatPercent, formatStatRate } from './data/statFormat'
import { chooseHero, stats, useGame } from './store/gameStore'
import { economyAudio } from './engine/EconomyAudio'
import { economyNotice } from './store/economyResult'
import { fallbackImage, preloadHeroViews } from './graphics/SpriteRenderer'

const theme = (id: number) => ({ '--aura': heroes[id].color }) as CSSProperties

export function HeroImage({
  id, view = 0, alt = '', thumbnail = false,
}: { id: number; view?: number; alt?: string; thumbnail?: boolean }) {
  const source = thumbnail
    ? (format: 'webp' | 'png') => heroThumbnail(id, format)
    : (format: 'webp' | 'png') => heroImage(id, views[view], format)
  return (
    <img
      alt={alt}
      src={source('webp')}
      onError={(e) => {
        const img = e.currentTarget
        if (isWebpAsset(img.src)) img.src = source('png')
        else if (!img.src.startsWith('data:')) img.src = fallbackImage(id, view)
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
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const selectHero = async (target: number, payment?: keyof typeof unlockPrice) => {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setNotice('')
    try {
      const result = await chooseHero(target, payment, s.profile)
      economyAudio(
        result,
        result.charged && Object.values(result.charged).some((n) => n > 0) ? 'purchase' : 'equip',
      )
      setNotice(result.saved && result.applied ? '' : economyNotice(result))
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  useEffect(() => {
    preloadHeroViews(id)
  }, [id])
  const [boosted, boost] = useState(false)
  const h = heroes[id],
    owned = s.characters.includes(id),
    equipped = s.hero === id
  const equippedStats = stats(s, id)
  const values = boosted ? equippedStats : h
  const glows = s.equipped.some((item) => item >= 0 && s.upgrades[item] > 10)
  const Passive = symbols[h.power]
  const lines = [
    [Heart, 'ÉP', values.hp, '#ff7789'],
    [Swords, 'TÁM', values.attack, '#ffa34d'],
    [Crosshair, 'Kritikus esély', formatStatPercent(values.crit), '#ffcb6e'],
    [Zap, 'Kritikus sebzés', formatStatPercent(values.critDamage), '#e9a1f2'],
    [Wind, 'Támadási sebesség', formatStatRate(values.rate), '#8cdeff'],
    [Footprints, 'Mozgási sebesség', formatStatPercent(values.speed), '#8de7cd'],
    [
      Shield,
      'Páncél',
      formatStatPercent(values.armor),
      '#b5bbff',
    ],
    [
      ShieldHalf,
      'Kitérés',
      formatStatPercent(values.evasion),
      '#ade687',
    ],
    [
      Droplet,
      'Életelszívás',
      formatStatPercent(values.leech),
      '#ff818e',
    ],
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
              <HeroImage id={i} thumbnail />
              <span>{hero.name}</span>
              {i === s.hero ? <Check className="worn" /> : !s.characters.includes(i) && <Lock />}
            </button>
          ))}
        </div>
      </div>
      <div className="spotlight">
        <MenuArtwork kind="camp" spotlight />
        <div className="hero-name">
          <h3>{h.name}</h3>
          <span>{h.role}</span>
        </div>
        <div className={glows ? 'carousel phase5-character-glow' : 'carousel'}>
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
            <button className="gold" disabled={pending || equipped} onClick={() => void selectHero(id)}>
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
                  onClick={() => void selectHero(id, method)}
                  disabled={pending || s[method] < unlockPrice[method]}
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
        {notice && (
          <p role="status" className="gear-notice">
            {notice}
          </p>
        )}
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
            title="Felszereléssel és adottságokkal"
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
        <section className="phase5-hero-sets" aria-label="Felszerelés-szettbónuszok">
          <h3>Szettbónuszok</h3>
          {equippedStats.gear.sets.every((count) => count === 0) && <p>Nincs viselt szettdarab.</p>}
          {sets6.map((set, i) => {
            const count = equippedStats.gear.sets[i]
            return (
              count > 0 && (
                <div key={set.name}>
                  <strong>
                    {set.name} · {count}/4
                  </strong>
                  <p>
                    {count >= 2 ? 'Aktív' : 'Inaktív'} · 2/4: {set.two}
                  </p>
                  <p>
                    {count === 4 ? 'Aktív' : 'Inaktív'} · 4/4: {set.four}
                  </p>
                </div>
              )
            )
          })}
        </section>
      </div>
    </div>
  )
}
