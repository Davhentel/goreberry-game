import {
  Infinity as Infinite,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Lock,
  Skull,
  Swords,
  Flame,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { asset, optimizedAsset, isWebpAsset, ranks } from '../catalog'
import { daily, biomes, trials, difficulty, encounter, type RunMode } from '../data/biomes20'
import { stats, useGame, type Save } from '../store/gameStore'
import { previewCurrency } from '../engine/LootReward'
import { roomVictoryReward } from '../engine/VictoryReward'
import type { Room, Hud } from '../engine/Room'

export function Modes({ start }: { start: (mode: RunMode) => void }) {
  const { records } = useGame()
  const [day, setDay] = useState(() => daily().day)
  useEffect(() => {
    const refresh = () => setDay(daily().day)
    refresh()
    // Hidden tabs may throttle timers; recheck immediately when they become active.
    const timer = window.setInterval(refresh, 1000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return (
    <div className="modes">
      <button className="endless" onClick={() => start('endless')}>
        <Infinite />
        <strong>
          Végtelen
          <br />
          Mészárszék
        </strong>
        <small>
          {records.waves} hullám • {records.maxDps} sebzés/mp
        </small>
      </button>
      <button className="daily" onClick={() => start('daily')}>
        <CalendarDays />
        <strong>
          Napi
          <br />
          Kínzó-Kihívás
        </strong>
        <small>{day === records.day ? records.daily : 0}/10 • Dupla Vérgyémánt</small>
      </button>
    </div>
  )
}
function RewardPreview({ save, reward }: { save: Save; reward: { gems: number; shards: number } }) {
  const fit = previewCurrency(save, { gold: 0, gems: reward.gems, shards: reward.shards })
  const capped = fit.gems < reward.gems || fit.shards < reward.shards
  return (
    <p>
      Alapjutalom: {reward.gems} Vérgyémánt és {reward.shards} Lélekszilánk
      {' (jelenleg befér: '}
      {fit.gems} / {fit.shards}
      {capped ? ' — tárca megtelt' : ''}).
    </p>
  )
}
function BiomeImage({ id, alt, lazy = false }: { id: number; alt: string; lazy?: boolean }) {
  const stem = `biomes/${id + 1}`
  return (
    <img
      src={optimizedAsset(stem)}
      alt={alt}
      loading={lazy ? 'lazy' : 'eager'}
      onError={(e) => {
        if (isWebpAsset(e.currentTarget.src)) e.currentTarget.src = optimizedAsset(stem, 'png')
      }}
    />
  )
}
export function Levels({ play }: { play: (level: number) => void }) {
  const s = useGame()
  const [chapter, set] = useState(Math.floor((s.level - 1) / 10))
  const id = chapter % 20,
    area = biomes[id],
    base = chapter * 10,
    lastRoom = encounter(base + 10),
    reward = roomVictoryReward('campaign', stats(s).gear.sets[5]),
    first = chapter < 20 ? 0 : chapter < 35 ? 20 : 35
  return (
    <div className="stack worlds">
      <div className="world-card">
        <BiomeImage id={id} alt={area.name} />
        <div>
          <small>
            {difficulty(base + 1)} • {base + 1}–{base + 10}. szint
          </small>
          <h3>{area.name}</h3>
          <p>
            {area.trap} • {area.weather}
          </p>
          <p>5. {area.mini} · 9. Vér-Oltár</p>
          <strong>
            10. {lastRoom.title} • {lastRoom.phases} fázis
          </strong>
          {lastRoom.world !== id && <p>Finálé helyszíne: {lastRoom.biome.name}</p>}
        </div>
        <img src={asset('bosses/' + (lastRoom.world + 1) + '.png')} alt={lastRoom.title} />
      </div>
      <div className="chapter">
        <button aria-label="Előző fejezet" disabled={!chapter} onClick={() => set(chapter - 1)}>
          <ChevronLeft />
        </button>
        <select aria-label="Fejezet" value={chapter} onChange={(e) => set(+e.target.value)}>
          {Array.from({ length: 50 }, (_, i) => (
            <option key={i} value={i}>
              {i + 1}. {biomes[i % 20].name} · {difficulty(i * 10 + 1)}
            </option>
          ))}
        </select>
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
          const level = base + i + 1,
            info = encounter(level)
          return (
            <button
              key={i}
              className={level === s.level ? 'selected' : ''}
              disabled={level > s.unlocked}
              onClick={() => play(level)}
            >
              {level > s.unlocked ? (
                <Lock />
              ) : info.mini || info.boss ? (
                <Skull />
              ) : info.elite || info.chaos ? (
                <Flame />
              ) : (
                <Swords />
              )}
              {level}. szint
              <small>
                {info.boss
                  ? 'Főellenfél'
                  : info.mini
                    ? 'Kisfőellenfél'
                    : info.elite
                      ? 'Elit'
                      : info.waves + ' hullám'}
              </small>
            </button>
          )
        })}
      </div>
      <RewardPreview save={s} reward={reward} />
      <p>A kisfőellenfél után +35% ÉP és legalább Ritka képesség jár.</p>
      <div className="atlas">
        {Array.from({ length: first === 0 ? 20 : 15 }, (_, index) => {
          const n = first + index,
            id = n % 20
          return (
            <button
              key={n}
              aria-pressed={n === chapter}
              onClick={(e) => {
                set(n)
                e.currentTarget.closest('.scroll')?.scrollTo({ top: 0 })
              }}
            >
              <BiomeImage id={id} alt="" lazy />
              <small>
                {n * 10 + 1}–{n * 10 + 10}
              </small>
              <span>{biomes[id].name}</span>
            </button>
          )
        })}
      </div>
      {base >= 200 && (
        <p>
          {base >= 350
            ? 'Két kisfőellenfél • Háromfázisú főellenfelek'
            : 'Robbanó halál, fagyasztó aura vagy pajzs • Kétszeres Ultimátum-esély'}
        </p>
      )}
    </div>
  )
}
export function BattleInfo({ game, hud }: { game: Room; hud: Hud }) {
  const { room } = game
  return (
    <>
      {game.isDaily && !room.boss && <div className="trial">{trials[game.run.trial.mutator]}</div>}
      {room.mini && (
        <div className="boss-hp">
          {room.title}
          {room.hell ? ' ×2' : ' • ' + hud.phase + '/' + room.phases + '. fázis'}
        </div>
      )}
      {room.boss && (
        <div className="boss-hp">
          <i style={{ width: hud.bossHp * 100 + '%' }} />
          {room.title} • {hud.phase}/{room.phases}. fázis
        </div>
      )}
      {hud.banner > 0 && (
        <div className="boss-intro">
          <b>HARC!</b>
          <strong>{room.title}</strong>
          <img alt="" src={asset('bosses/' + (room.world + 1) + '.png')} />
        </div>
      )}
      {hud.label && (
        <div className="combo">
          <b>
            {hud.combo}× {hud.label}
          </b>
          <small>+15% Támadási sebesség • +20% Aranyfog</small>
        </div>
      )}
    </>
  )
}
export function RoomInfo({ game }: { game: Room }) {
  const save = useGame()
  const { room, isDaily, endless, run, level, expectedVictoryReward: reward } = game
  return (
    <>
      <p>
        {endless
          ? 'Végtelen Mészárszék'
          : isDaily
            ? 'Napi Kínzó-Kihívás • ' + room.room + '/10'
            : level + '. szint · ' + difficulty(level)}{' '}
        · {room.biome.name}
      </p>
      <p>
        {room.title} • {room.biome.trap}
      </p>
      {isDaily && <p>{trials[run.trial.mutator]} • Dupla Vérgyémánt</p>}
      {!endless && <RewardPreview save={save} reward={reward} />}
    </>
  )
}
export function Rewards({ game, hud }: { game: Room; hud: Hud }) {
  const { room, offer, traded, drops } = game
  return (
    <>
      {drops.length > 0 && <p>Zsákmány · {drops.join(' · ')}</p>}
      {game.stats.convertedDrops > 0 && (
        <p>
          Tárgykészlet megtelt – átváltva ({game.stats.convertedDrops} db)
          {game.stats.conversionGold > 0 && ' · +' + game.stats.conversionGold + ' Aranyfog'}
          {game.stats.conversionShards > 0 && ' · +' + game.stats.conversionShards + ' Lélekszilánk'} (a
          fenti valutákban szerepel)
        </p>
      )}
      {game.stats.cappedDrops > 0 && (
        <p>Tárgy- és valutaplafon – {game.stats.cappedDrops} zsákmány nem volt átadható.</p>
      )}
      {game.isDaily && room.room === 10 && hud.hp > 0 && <h3>Napi kihívás teljesítve!</h3>}
      {offer && (
        <div className="portal">
          <h3>{room.elite ? 'Vér-Oltár' : 'Titkos portál • Bűnös Kereskedő'}</h3>
          <strong>
            {room.elite ? 'Áldozat' : 'Ördög Alkuja'} · {ranks[offer.tier]} · {offer.name}
          </strong>
          <p>{offer.describe(game.skills.level(offer.id) + 1)}</p>
          <button onClick={() => game.trade()}>Elfogadom • −25% maximális ÉP</button>
        </div>
      )}
      {traded && (
        <h3>
          {traded} • Új maximális ÉP {hud.max}
        </h3>
      )}
    </>
  )
}
