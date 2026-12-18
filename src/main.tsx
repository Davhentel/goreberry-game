import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChevronRight,
  Settings,
  Play,
  Pause,
  MoveRight,
  Skull,
  Heart,
  Map,
  Smartphone,
  X,
  House,
} from 'lucide-react'
import { HeroImage } from './Characters'
import { loadHero } from './graphics/SpriteRenderer'
import { asset, heroes, worldIndex, worlds } from './catalog'
import { Room, type Hud, type Screen } from './engine/Room'
import { audioSynth } from './engine/AudioSynth'
import { lowHealthStrength } from './engine/CombatFeedback'
import { RunSummaryModal } from './components/RunSummaryModal'
import { update, useGame, type Cheats } from './store/gameStore'
import { Admin, Icon, Money, Panel, Preferences, Section, tabs } from './Panels'
import { SkillDraftModal, ActiveSkills } from './components/SkillDraftModal'
import { SkillSystem } from './engine/SkillSystem'
import { BattleInfo, Levels, Modes, Rewards, RoomInfo } from './components/Worlds'
import { daily, type RunMode } from './data/biomes20'
import type { Run } from './engine/Room'
import './styles.css'
import './characters.css'
import './components/draft.css'
import './components/worlds.css'

function Camp({ open, play }: { open: (i: number) => void; play: (mode: RunMode) => void }) {
  const s = useGame()
  useEffect(() => {
    loadHero(s.hero)
  }, [s.hero])
  return (
    <div className="camp">
      <img className="logo" src={asset('ui/title.png')} alt="VÉRBOGYÓ: Vidám Kis Mészárlás" />
      <div className="sparks" aria-hidden>
        {Array.from({ length: 28 }, (_, i) => (
          <i
            key={i}
            style={{
              left: 10 + ((i * 37) % 80) + '%',
              bottom: ((i * 13) % 65) + '%',
              animationDelay: -i * 0.48 + 's',
            }}
          />
        ))}
      </div>
      <button
        className={
          s.equipped.some((item) => item >= 0 && s.upgrades[item] > 10)
            ? 'hero phase5-character-glow'
            : 'hero'
        }
        style={{ color: heroes[s.hero].color }}
        aria-label={'Karakter · ' + heroes[s.hero].name}
        onClick={() => open(1)}
      >
        <HeroImage id={s.hero} alt={heroes[s.hero].name} />
      </button>
      <Modes start={play} />
      <div className="start">
        <button onClick={() => play('campaign')} className="launch">
          <Play fill="currentColor" />
          <span>
            MÉSZÁRLÁS
            <br />
            INDÍTÁSA
          </span>
        </button>
        <button className="stage" onClick={() => open(9)}>
          <Map />
          {s.level}. SZINT <b>·</b> {worlds[worldIndex(s.level)][0]} <ChevronRight />
        </button>
      </div>
    </div>
  )
}

function App() {
  const s = useGame()
  const [page, open] = useState(0)
  const [tip, showTip] = useState(true)
  const [run, start] = useState(0)
  const [screen, setScreen] = useState<Screen>('fight')
  const [hud, showHud] = useState<Hud>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<Room | null>(null)
  const cheats = useRef<Cheats>({ god: false, kill: false, speed: 1 })
  const [options, setOptions] = useState(cheats.current)
  const [queued] = useState(() => ({
    skills: new SkillSystem(),
    carry: undefined as Room['carry'] | undefined,
  }))
  const current = useRef<Run>({ mode: 'campaign', level: 1, trial: daily() })
  function play(level: number, mode: RunMode = 'campaign', continuing = false) {
    if (continuing && engine.current) {
      queued.skills = engine.current.skills
      queued.carry = engine.current.carry
    }
    current.current = { level, mode, trial: continuing ? current.current.trial : daily() }
    void audioSynth.unlock()
    if (mode === 'campaign')
      update((g) => {
        g.level = level
        g.unlocked = Math.max(level, g.unlocked)
      })
    open(0)
    setScreen('fight')
    showHud(undefined)
    start((i) => i + 1)
  }
  function launch(mode: RunMode) {
    play(mode === 'campaign' ? s.level : mode === 'daily' ? daily().world * 10 + 1 : 1, mode)
  }
  function camp() {
    open(0)
    start(0)
    setScreen('fight')
  }
  useEffect(() => {
    if (!run || !canvas.current) return
    const room = new Room(
      canvas.current,
      () => cheats.current,
      showHud,
      setScreen,
      queued.skills,
      current.current,
      queued.carry,
    )
    queued.skills = new SkillSystem()
    queued.carry = undefined
    engine.current = room
    return () => {
      room.destroy()
      engine.current = null
    }
  }, [run])
  useEffect(() => {
    audioSynth.setVolumes({ music: s.settings.music, effects: s.settings.sound })
  }, [s.settings.music, s.settings.sound])
  useEffect(() => {
    const syncVisibility = () => audioSynth.setHidden(document.hidden)
    const hide = () => audioSynth.setHidden(true)
    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', syncVisibility)
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', syncVisibility)
      audioSynth.setScene('silence')
    }
  }, [])
  useEffect(() => {
    audioSynth.setScene(
      !run
        ? 'menu'
        : screen !== 'fight' && screen !== 'draft'
          ? 'silence'
          : engine.current?.room.boss
            ? 'boss'
            : 'battle',
    )
  }, [run, screen, hud?.world])
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (e.key === 'Escape' && page && !document.querySelector('[role=alertdialog]')) open(0)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [page])
  const h = heroes[s.hero],
    game = engine.current
  const danger = hud ? lowHealthStrength(hud.hp, hud.max) : 0
  return (
    <main
      className="game h-dvh w-screen overflow-hidden select-none touch-none"
      onPointerDown={(e) => {
        const isButton = (e.target as Element).closest('button')
        void audioSynth.unlock().then(() => {
          if (isButton) audioSynth.play('click')
        })
      }}
      onKeyDown={() => {
        void audioSynth.unlock()
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {!run ? (
        <>
          <div className="backdrop" style={{ backgroundImage: 'url(' + asset('ui/camp.jpg') + ')' }} />
          {page === 0 && <Camp open={open} play={launch} />}
          <div className="top">
            <button className="profile" onClick={() => open(1)}>
              <div className="portrait">
                {s.hero === 0 ? <img alt="" src={asset('ui/berry.png')} /> : <HeroImage id={s.hero} />}
              </div>
              <span>
                <small>{s.unlocked}. SZINT</small>
                {h.name}
              </span>
            </button>
            <div className="currencies">
              {[s.gold, s.gems, s.shards].map((n, i) => (
                <button key={i} onClick={() => open(5)}>
                  <Money amount={n} currency={i} compact />
                </button>
              ))}
            </div>
            <button aria-label="Beállítások" className="square settings" onClick={() => open(8)}>
              <Settings strokeWidth={3} />
            </button>
          </div>
          <nav aria-label="A Kínzó-Tábor">
            {tabs.map((label, i) => (
              <button
                key={i}
                className={page === i || (i === 0 && page === 9) ? 'active' : ''}
                onClick={() => open(i)}
              >
                <Icon id={i} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </>
      ) : (
        <>
          <canvas
            className="absolute inset-0 w-full h-full touch-none select-none"
            ref={canvas}
            aria-label="Harci aréna"
          />
          {screen === 'fight' && hud && game && (
            <>
              {danger > 0 && (
                <div
                  aria-hidden="true"
                  className={'vignette' + (s.settings.gore === 0 ? ' vignette-gentle' : '')}
                  style={
                    { '--danger': danger, '--pulse': 1040 - danger * 430 + 'ms' } as React.CSSProperties
                  }
                />
              )}
              <div className="hud">
                <div className="health">
                  <Heart fill="#ef2448" size={18} />
                  <span>
                    {hud.hp} / {hud.max} ÉP
                  </span>
                  <i style={{ width: (100 * hud.hp) / hud.max + '%' }} />
                </div>
                <span>
                  {game.endless
                    ? '∞ ' + hud.wave + '. hullám'
                    : (game.isDaily ? game.room.room + '/10. szoba' : game.level + '. szint') +
                      ' · ' +
                      (game.room.mini
                        ? 'Kisfőellenfél'
                        : game.room.boss
                          ? 'Főellenfél'
                          : hud.wave + '/' + game.room.waves + '. hullám')}
                </span>
                <span className="counter">
                  <Skull size={17} />
                  {hud.kills} <Money amount={hud.gold} currency={0} />
                </span>
                {s.settings.fps && <small>{hud.fps} FPS</small>}
                <button
                  className="square"
                  aria-label="Szünet / Admin"
                  onClick={() => engine.current?.pause()}
                >
                  <Pause fill="currentColor" />
                </button>
              </div>
              <BattleInfo game={game} hud={hud} />
              <div className="power-meter" style={{ borderColor: h.color }}>
                <span>{h.skill}</span>
                <b style={{ color: h.color }}>{hud.ability}</b>
              </div>
              <button
                className="dash"
                disabled={hud.dash > 0}
                onPointerDown={(e) => {
                  e.preventDefault()
                  engine.current?.dash()
                }}
                onClick={(e) => {
                  if (!e.detail) engine.current?.dash()
                }}
              >
                <MoveRight />
                {hud.dash > 0 ? hud.dash.toFixed(1).replace('.', ',') + ' mp' : 'Kitérés'}
              </button>
            </>
          )}
          {screen !== 'fight' && page === 0 && (
            <div className="veil">
              {screen === 'draft' ? (
                engine.current && <SkillDraftModal room={engine.current} hp={hud?.hp ?? 0} />
              ) : screen === 'pause' ? (
                <div role="dialog" aria-modal="true" aria-label="Szünet" className="dialog">
                  <h2>Szünet</h2>
                  {game && <RoomInfo game={game} />}
                  <p>
                    {s.settings.twin ? 'Célzás egérrel vagy a jobb karral.' : 'Állj meg a lövéshez!'}
                  </p>
                  <div className="row">
                    <button className="gold" onClick={() => engine.current?.resume()}>
                      <Play /> Folytatás
                    </button>
                    <button onClick={() => open(7)}>ADMIN</button>
                    <button onClick={() => open(8)}>Beállítások</button>
                    {game?.endless && (
                      <button onClick={() => game.endEndless()}>Mészárszék lezárása</button>
                    )}
                  </div>
                  {game && <ActiveSkills skills={game.skills} />}
                  {!game?.endless && (
                    <button onClick={camp}>
                      <House /> A Kínzó-Tábor
                    </button>
                  )}
                </div>
              ) : (
                game && (
                  <RunSummaryModal
                    stats={game.stats}
                    won={screen === 'won'}
                    title={
                      screen === 'ended'
                        ? 'Mészárszék lezárva'
                        : screen === 'won'
                          ? 'Győzelem!'
                          : 'Elvéreztél!'
                    }
                    bosses={game.stats.bosses}
                    gold={game.stats.rewardGold}
                    gems={game.stats.gems}
                    shards={game.stats.shards}
                    categories={game.stats.categories}
                    onContinue={
                      screen === 'won' && game.continues
                        ? () => play(game.level + 1, game.run.mode, true)
                        : undefined
                    }
                    onRetry={() => launch(current.current.mode)}
                    onMenu={camp}
                  >
                    {screen === 'lost' && <p style={{ color: h.color }}>{h.epitaph}</p>}
                    {hud && <Rewards game={game} hud={hud} />}
                    <ActiveSkills skills={game.skills} />
                  </RunSummaryModal>
                )
              )}
            </div>
          )}
        </>
      )}
      {page !== 0 && (
        <div className={'shade ' + (run ? 'in-fight' : '')}>
          <Panel
            title={page === 8 ? 'BEÁLLÍTÁSOK' : page === 9 ? 'PÁLYAVÁLASZTÓ' : tabs[page]}
            close={() => open(0)}
            icon={page < 8 ? page : undefined}
          >
            {page === 8 ? (
              <Preferences inFight={!!run} />
            ) : page === 9 ? (
              <Levels play={play} />
            ) : page === 7 ? (
              <Admin
                jump={play}
                cheats={options}
                setCheats={(c) => {
                  cheats.current = c
                  setOptions(c)
                }}
                skills={engine.current?.skills ?? queued.skills}
                grant={(id) => (engine.current ? engine.current.grant(id) : queued.skills.grant(id))}
              />
            ) : (
              <Section index={page} />
            )}
          </Panel>
        </div>
      )}
      {tip && !run && !page && (
        <button className="rotate" onClick={() => showTip(false)}>
          <Smartphone />
          Fordítsd el a telefont fektetett állásba a legjobb harci élményért!
          <X />
        </button>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
