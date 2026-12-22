import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useModalFocus } from './components/useModalFocus'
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
import { MenuArtwork, useIdleHeroPreload } from './components/MenuArtwork'
import { asset, heroes, worldIndex, worlds } from './catalog'
import { Room, ProfileChangedError, type Hud, type Screen } from './engine/Room'
import { audioSynth } from './engine/AudioSynth'
import { lowHealthStrength } from './engine/CombatFeedback'
import { RunSummaryModal } from './components/RunSummaryModal'
import { ReviveModal } from './components/ReviveModal'
import { CurrencyBalanceBar } from './components/CurrencyBalanceBar'
import { SaveRecoveryModal } from './components/SaveRecoveryModal'
import { AudioResumePrompt } from './components/AudioResumePrompt'
import {
  update,
  useGame,
  getState,
  getSaveStatus,
  checkProfile,
  preflightSave,
  notifySaveMessage,
  watch,
  type Cheats,
} from './store/gameStore'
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

function Camp({
  open,
  play,
}: {
  open: (i: number, source?: HTMLElement) => void
  play: (mode: RunMode) => void
}) {
  const s = useGame()
  useIdleHeroPreload(s.hero)
  return (
    <div className="camp">
      <MenuArtwork kind="title" />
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
        data-panel-source="camp-hero"
        onClick={(e) => open(1, e.currentTarget)}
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
        <button
          className="stage"
          data-panel-source="camp-stage"
          onClick={(e) => open(9, e.currentTarget)}
        >
          <Map />
          {s.level}. SZINT <b>·</b> {worlds[worldIndex(s.level)][0]} <ChevronRight />
        </button>
      </div>
    </div>
  )
}

function App() {
  const s = useGame()
  const [page, setPage] = useState(0)
  const opener = useRef<{ element: HTMLElement; id?: string } | null>(null)
  const restorePanel = useRef(false)
  function open(next: number, source?: HTMLElement) {
    if (next && source) opener.current = { element: source, id: source.dataset.panelSource }
    if (!next && page) restorePanel.current = true
    setPage(next)
  }
  useLayoutEffect(() => {
    if (page || !restorePanel.current) return
    restorePanel.current = false
    const source = opener.current
    if (source?.element.isConnected) source.element.focus({ preventScroll: true })
    else if (source?.id)
      document
        .querySelector<HTMLElement>('[data-panel-source="' + source.id + '"]')
        ?.focus({ preventScroll: true })
    opener.current = null
  }, [page])
  const [tip, showTip] = useState(true)
  const [run, start] = useState(0)
  const [screen, setScreen] = useState<Screen>('fight')
  const pauseTitle = useId()
  const pauseModal = useRef<HTMLDivElement>(null)
  const pauseHeading = useRef<HTMLHeadingElement>(null)
  const lastScreen = useRef<Screen>('fight')
  const [hud, showHud] = useState<Hud>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<Room | null>(null)
  const cheats = useRef<Cheats>({ god: false, kill: false, speed: 1 })
  const [options, setOptions] = useState(cheats.current)
  const [queued] = useState(() => ({
    skills: new SkillSystem(Math.random, s.profile),
    carry: undefined as Room['carry'] | undefined,
  }))
  const current = useRef<Run>({ mode: 'campaign', level: 1, trial: daily(), profileId: s.profile })
  const observedProfile = useRef(s.profile)
  const launching = useRef<{ profileId: string } | null>(null)
  const profileNotice = 'A mentési profil megváltozott egy másik lapon — a korábbi futam lezárult.'

  function discardProfile(profileId: string) {
    observedProfile.current = profileId
    launching.current = null
    engine.current?.destroy()
    engine.current = null
    queued.skills = new SkillSystem(Math.random, profileId)
    queued.carry = undefined
    current.current = { mode: 'campaign', level: getState().level, trial: daily(), profileId }
    cheats.current = { god: false, kill: false, speed: 1 }
    setOptions(cheats.current)
    // Unmount the previous profile's panels rather than retaining any selected
    // inventory/forge item, reveal, queued power or destructive confirmation.
    opener.current = null
    restorePanel.current = false
    setPage(0)
    start(0)
    setScreen('fight')
    showHud(undefined)
    notifySaveMessage(profileNotice)
  }
  useLayoutEffect(() => {
    const syncProfile = () => {
      const profileId = getState().profile
      if (observedProfile.current !== profileId) discardProfile(profileId)
      else if (getSaveStatus().blocked) launching.current = null
    }
    const unsubscribe = watch(syncProfile)
    syncProfile()
    return unsubscribe
  }, [])

  async function play(
    level: number,
    mode: RunMode = 'campaign',
    continuing = false,
    trial = daily(),
    adminJump = false,
    expectedRoom?: Room,
  ) {
    // Use the profile attached to the rendered initiating view, not whatever
    // profile happens to be current when the queued lock finally resolves.
    const profileId = expectedRoom?.profileId ?? s.profile
    if (
      launching.current ||
      engine.current?.pendingCommit ||
      !Number.isInteger(level) ||
      level < 1 ||
      (mode !== 'endless' && level > 500) ||
      !checkProfile(profileId) ||
      (continuing && (!expectedRoom || expectedRoom !== engine.current || !expectedRoom.continues))
    )
      return

    const request = { profileId }
    launching.current = request
    // Keep audio unlock inside the initiating user gesture, before the save lock waits.
    void audioSynth.unlock()
    try {
      const previous = engine.current
      if (previous && !(await previous.flushCombatLoot())) return
      if (
        launching.current !== request ||
        engine.current !== previous ||
        !(await preflightSave(profileId)) ||
        launching.current !== request ||
        !checkProfile(profileId) ||
        (continuing && expectedRoom !== engine.current)
      )
        return
      if (mode === 'campaign') {
        let allowed = false
        const saved = await update((g) => {
          if (
            launching.current !== request ||
            getSaveStatus().blocked ||
            (continuing && expectedRoom !== engine.current)
          )
            return
          if (adminJump) g.unlocked = Math.max(level, g.unlocked)
          else if (level > g.unlocked) return
          g.level = level
          allowed = true
        }, profileId)
        if (!saved || !allowed) {
          if (saved && !allowed && getState().profile === profileId && launching.current === request)
            notifySaveMessage('Ez a szint még nincs feloldva az aktuális mentésben.')
          return
        }
      }
      if (
        launching.current !== request ||
        !checkProfile(profileId) ||
        (continuing && expectedRoom !== engine.current)
      )
        return

      if (continuing && expectedRoom) {
        queued.skills = expectedRoom.skills
        queued.carry = expectedRoom.carry
      } else {
        // Only camp grants belonging to this profile may seed a fresh run.
        if (queued.skills.profileId !== profileId)
          queued.skills = new SkillSystem(Math.random, profileId)
        queued.carry = undefined
      }
      current.current = {
        level,
        mode,
        trial: continuing && expectedRoom ? expectedRoom.run.trial : trial,
        profileId,
      }
      open(0)
      setScreen('fight')
      showHud(undefined)
      start((i) => i + 1)
    } finally {
      if (launching.current === request) launching.current = null
    }
  }
  function jumpAdmin(level: number) {
    return play(level, 'campaign', false, daily(), true)
  }
  function launch(mode: RunMode) {
    const trial = daily()
    void play(
      mode === 'campaign' ? s.level : mode === 'daily' ? trial.world * 10 + 1 : 1,
      mode,
      false,
      trial,
    )
  }
  async function camp() {
    launching.current = null
    const previous = engine.current
    if (previous && previous.profileId === getState().profile) {
      if (!(await previous.flushCombatLoot())) return
      if (engine.current !== previous || previous.profileId !== getState().profile) return
    }
    previous?.destroy()
    engine.current = null
    queued.skills = new SkillSystem(Math.random, getState().profile)
    queued.carry = undefined
    open(0)
    start(0)
    setScreen('fight')
    showHud(undefined)
  }
  useEffect(() => {
    if (!run || !canvas.current) return
    const request = current.current
    if (
      !checkProfile(request.profileId) ||
      queued.skills.profileId !== request.profileId ||
      (queued.carry && queued.carry.profileId !== request.profileId)
    ) {
      if (observedProfile.current !== getState().profile) discardProfile(getState().profile)
      else camp()
      return
    }
    let room: Room
    try {
      room = new Room(
        canvas.current,
        () => cheats.current,
        showHud,
        setScreen,
        queued.skills,
        request,
        queued.carry,
      )
    } catch (error) {
      if (!(error instanceof ProfileChangedError)) throw error
      // Another document can replace storage even between the preceding read
      // and construction. Abort the launch without leaving a blank arena.
      if (observedProfile.current !== getState().profile) discardProfile(getState().profile)
      else camp()
      return
    }
    queued.skills = new SkillSystem(Math.random, request.profileId)
    queued.carry = undefined
    engine.current = room
    return () => {
      room.destroy()
      if (engine.current === room) engine.current = null
    }
  }, [run])
  useEffect(() => {
    audioSynth.setVolumes({ music: s.settings.music, effects: s.settings.sound })
    audioSynth.setMuted(s.settings.muted)
  }, [s.settings.music, s.settings.sound, s.settings.muted])
  useEffect(() => {
    const syncVisibility = () => {
      audioSynth.setHidden(document.hidden)
      if (!document.hidden) void audioSynth.resumeIfCreated()
    }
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
        : engine.current?.room.boss
            ? 'boss'
            : 'battle',
    )
    audioSynth.setMusicPaused(!!run && screen !== 'fight' && screen !== 'draft')
    audioSynth.setDucked(!!run && screen === 'draft')
  }, [run, screen, hud?.world])
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (e.key === 'Escape' && page && !document.querySelector('[aria-modal="true"]')) {
        e.preventDefault()
        e.stopPropagation()
        restorePanel.current = true
        setPage(0)
      }
    }
    document.addEventListener('keydown', close, true)
    return () => document.removeEventListener('keydown', close, true)
  }, [page])
  useModalFocus(pauseModal, pauseHeading, () => engine.current?.resume(), screen + ':' + page)
  useLayoutEffect(() => {
    if (run && screen === 'fight' && lastScreen.current === 'pause')
      document.querySelector<HTMLElement>('[data-fight-pause]')?.focus({ preventScroll: true })
    lastScreen.current = screen
  }, [screen, run])
  const h = heroes[s.hero],
    game = engine.current
  const danger = hud ? lowHealthStrength(hud.hp, hud.max) : 0
  return (
    <main
      className="game h-dvh w-screen overflow-hidden select-none touch-none"
      onPointerDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) void audioSynth.unlock()
      }}
      onKeyDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) void audioSynth.unlock()
      }}
      onClickCapture={(e) => {
        // Native click is the common activation event for a mouse, touch,
        // Enter and Space. Do not play again at pointerdown or on disabled
        // controls. Explicit audio controls supply their own cue.
        if (!e.nativeEvent.isTrusted) return
        const button = (e.target as Element).closest('button')
        if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true'
          || button.hasAttribute('data-audio-silent')) return
        void audioSynth.unlock(true).then(() => audioSynth.play('click'))
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {!run ? (
        <>
          <div className="backdrop">
            <MenuArtwork kind="camp" />
          </div>
          {page === 0 && <Camp open={open} play={launch} />}
          {!page && <AudioResumePrompt floating />}
          <div className="top">
            <button
              className="profile"
              data-panel-source="profile"
              onClick={(e) => open(1, e.currentTarget)}
            >
              <div className="portrait">
                {s.hero === 0 ? <img alt="" src={asset('ui/berry.png')} /> : <HeroImage id={s.hero} />}
              </div>
              <span>
                <small>{s.unlocked}. SZINT</small>
                {h.name}
              </span>
            </button>
            <CurrencyBalanceBar
              balances={[s.gold, s.gems, s.shards]}
              page={page}
              openShop={(source) => open(5, source)}
            />
            <button
              aria-label="Beállítások"
              className="square settings"
              data-panel-source="settings"
              onClick={(e) => open(8, e.currentTarget)}
            >
              <Settings strokeWidth={3} />
            </button>
          </div>
          <nav aria-label="A Kínzó-Tábor">
            {tabs.map((label, i) => (
              <button
                key={i}
                className={page === i || (i === 0 && page === 9) ? 'active' : ''}
                data-panel-source={'nav-' + i}
                aria-current={page === i || (i === 0 && page === 9) ? 'page' : undefined}
                onClick={(e) => open(i, e.currentTarget)}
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
              <AudioResumePrompt floating />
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
                {s.settings.fps && <small>{hud.fps} képkocka/mp</small>}
                <button
                  className="square"
                  aria-label="Szünet / Kezelőpult"
                  data-fight-pause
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
              ) : screen === 'revive' ? (
                game && <ReviveModal room={game} />
              ) : screen === 'pause' ? (
                <div
                  ref={pauseModal}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby={pauseTitle}
                  className="dialog"
                >
                  <h2 ref={pauseHeading} id={pauseTitle} tabIndex={-1}>
                    Szünet
                  </h2>
                  <AudioResumePrompt />
                  {game && <RoomInfo game={game} />}
                  <p>
                    {s.settings.twin ? 'Célzás egérrel vagy a jobb karral.' : 'Állj meg a lövéshez!'}
                  </p>
                  <div className="row">
                    <button className="gold" onClick={() => engine.current?.resume()}>
                      <Play /> Folytatás
                    </button>
                    <button data-panel-source="pause-admin" onClick={(e) => open(7, e.currentTarget)}>
                      KEZELŐPULT
                    </button>
                    <button data-panel-source="pause-settings" onClick={(e) => open(8, e.currentTarget)}>
                      Beállítások
                    </button>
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
                    gold={game.stats.rewardGold}
                    gems={game.stats.gems}
                    shards={game.stats.shards}
                    categories={game.stats.categories}
                    onContinue={
                      screen === 'won' && game.continues
                        ? () => play(game.level + 1, game.run.mode, true, game.run.trial, false, game)
                        : undefined
                    }
                    onRetry={() => {
                      if (checkProfile(game.profileId) && engine.current === game) launch(game.run.mode)
                    }}
                    onMenu={camp}
                    pendingCommit={!!game.pendingCommit}
                    commitBusy={game.commitBusy}
                    onCommitRetry={() => void game.retryPendingCommit()}
                    onDiscard={() => {
                      if (game.discardPendingCommit()) camp()
                    }}
                  >
                    {screen === 'lost' && <p style={{ color: h.color }}>{h.epitaph}</p>}
                    {hud && !game.pendingCommit && <Rewards game={game} hud={hud} />}
                    <ActiveSkills skills={game.skills} />
                  </RunSummaryModal>
                )
              )}
            </div>
          )}
        </>
      )}
      {page !== 0 && (
        <div key={s.profile} className={'shade ' + (run ? 'in-fight' : '')}>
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
                jump={jumpAdmin}
                cheats={options}
                setCheats={(c) => {
                  cheats.current = c
                  setOptions(c)
                }}
                skills={engine.current?.skills ?? queued.skills}
                grant={(id) => {
                  if (!checkProfile(s.profile) || queued.skills.profileId !== s.profile) return false
                  return engine.current ? engine.current.grant(id) : queued.skills.grant(id)
                }}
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
      <SaveRecoveryModal />
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
