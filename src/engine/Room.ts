import {
  AnimationSystem,
  shadowFactor,
  defeatDuration,
  scatter,
  advanceFragments,
} from '../graphics/AnimationSystem'
import { paintDefeat, detonationTimes } from '../graphics/Defeat'
import { halo, drawFragments } from '../graphics/ActorEffects'
import { enemies } from '../data/enemies'
import { asset, items } from '../catalog'
import {
  getState,
  getSaveStatus,
  economy,
  notifySaveMessage,
  MAX_CURRENCY,
  checkProfile,
  stats,
  update,
  watch,
  type Cheats,
  type Save,
} from '../store/gameStore'
import { applied, rejected, economyNotice } from '../store/economyResult'
import { picture, paintHero, loadHero, foeImage } from '../graphics/SpriteRenderer'
import {
  ArenaRenderer,
  paintFoe,
  paintZone,
  paintHazard,
  paintProp,
  shadow,
} from '../graphics/ArenaRenderer'
import { encounter, waveIds, type RunMode, type Encounter, daily } from '../data/biomes20'
import { Arena, type Prop, type Hazard, type Danger } from './Arena'
import { createFoe, EnemyAI, phaseFloor, type Foe } from './Enemies'
import { RunStats, type DamageCategory } from './RunStats'
import { roomVictoryReward } from './VictoryReward'
import { commitRunReward, newCommitId, type PendingRunCommit } from './RunRewardCommit'
import { type CurrencyReward, type LootReward } from './LootReward'
import { CombatLootBatch, type CombatKill } from './CombatLootBatch'
import { hitStopMilliseconds, lowHealthStrength, shotVoice } from './CombatFeedback'
import { TouchControls } from './TouchControls'
import { createPools, ObjectPool, type Projectile } from './ObjectPool'
import { DecalCanvas } from './DecalCanvas'
import { GameLoop } from './GameLoop'
import { RenderInterpolation } from './RenderInterpolation'
import { backingSize, backingRatio } from './RenderResolution'
import { SkillSystem, cards, goldPrice } from './SkillSystem'
import { SkillCombat } from './SkillCombat'
import { resolveProtection, resolveSelfDetonation } from './CombatResolution'
import { applyStun } from './StatusEffects'
import { Phase5Combat, lootTier, type DamageKind } from './Phase5Combat'
import { distributeDamage, resolvedPartsAmount, weightDamageParts, type DamagePart } from './ElementalDamage'
import { paintFields, paintSkills, paintSkillShot, paintAilments } from '../graphics/SkillEffects'
import { audioSynth } from './AudioSynth'
import { DefenseAudio } from './DefenseAudio'
import { economyAudio } from './EconomyAudio'

import { HeroPowers, dist, type Target, type Point } from './HeroPowers'
import { paintGround, paintPowers, paintShot, paintStatus } from '../graphics/HeroEffects'

export type Run = { mode: RunMode; level: number; trial: ReturnType<typeof daily>; profileId: string }
export class ProfileChangedError extends Error {}
export type RunCarry = {
  profileId: string
  hp: number
  revived: boolean
  paidRevived: boolean
  stats: RunStats
  shardFifths: number
}
type Layer = Foe | Prop | Hazard | 'hero'
export type Hud = {
  hp: number
  max: number
  wave: number
  kills: number
  gold: number
  dash: number
  fps: number
  ability: string
  banner: number
  combo: number
  label: string
  phase: number
  bossHp: number
  world: number
}
export type Screen = 'fight' | 'pause' | 'draft' | 'revive' | 'won' | 'lost' | 'ended'
export const REVIVE_PRICE = 15
const damageCards = new Map<string, (typeof cards)[number]>(cards.map((card) => [card.key, card]))
const executions = new Set(['execute', 'scaffold', 'rain'])
const bound = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const tau = Math.PI * 2
export class Room {
  private ctx: CanvasRenderingContext2D
  private controls: TouchControls
  private pools = createPools()
  private decals = new DecalCanvas(1, 1)
  private loop: GameLoop
  private interpolation = new RenderInterpolation()
  private previousVisualTime = 0
  private unwatchSettings: () => void
  private state = getState()
  private hero = stats(this.state)
  private weapon = items[this.state.equipped[0]] ?? 'Alaptámadás'
  private shot = shotVoice(this.state.equipped[0])
  private sprites = loadHero(this.state.hero)
  level: number
  room: Encounter
  private arena = new Arena()
  private ai = new EnemyAI(this.arena, this.pools.EnemyProjectiles)
  private renderer = new ArenaRenderer()
  private layers: Layer[] = []
  private camera = { x: 0, y: 0 }
  private miniReward = false
  private unhurt = true
  private trial = -1
  readonly stats: RunStats
  offer?: ReturnType<SkillSystem['offer']>
  traded = ''
  readonly drops: string[]
  pendingCommit?: PendingRunCommit
  commitBusy = false
  private discardedCommit = false
  private lootBatch: CombatLootBatch
  private waitingForLoot = false
  get endless() {
    return this.run.mode === 'endless'
  }
  get isDaily() {
    return this.run.mode === 'daily'
  }
  get continues() {
    return !this.endless && (this.isDaily ? this.room.room < 10 : this.level < 500)
  }
  get draftTitle() {
    return this.miniReward ? 'Minitrófea • +35% ÉP • Ritka vagy jobb' : 'Válassz képességet!'
  }
  private tooth = picture(asset('ui/tooth.png'))
  private player = { x: 0, y: 0 }
  private foes: Foe[] = []
  private w = 0
  private h = 0
  private scale = 1
  private time = 0
  private nextHud = 0
  private invulnerable = 0
  private dashTime = 0
  private dx = 0
  private dy = 1
  private cooldown = 0
  private angle = 0
  private aiming = false
  private shake = 0
  private motion = new AnimationSystem()
  private fading: Foe[] = []
  private slow = 0
  private dying = 0
  private powers = new HeroPowers({
    hero: this.hero,
    player: this.player,
    foes: this.foes,
    pools: this.pools,
    damage: (enemy, amount, crit, source, kind, direct, parts) =>
      this.hit(enemy, amount, crit, source || undefined, kind, direct, parts),
    extraPierce: () => this.gear.penetration(),
    announce: (title, cue) => {
      this.motion.special()
      this.text(this.player, title, this.hero.color)
      this.burst(this.player, this.hero.color, 12)
      if (this.powers.beast) this.shake = 0.23
      audioSynth.play(cue)
    },
    sound: (cue) => audioSynth.play(cue),
    wall: (point) => {
      this.decals.splat(point.x, point.y, getState().settings.gore)
      this.shake = 0.12
    },
  })
  readonly skills: SkillSystem
  private combat: SkillCombat
  private gear: Phase5Combat
  private lifeFraction = 0
  private defenseAudio = new DefenseAudio()
  private shardFifths = 0
  private barrels = new ObjectPool(24, () => ({ x: 0, y: 0, wait: 0 }))
  private teddy = { x: 0, y: 0, duration: 0 }
  private plushSprite = picture(asset('enemies/5.png'))
  private revived = false
  private paidRevived = false
  private revivePending = false
  private destroyed = false
  private recoveryBlocked = false
  private afterRecovery: Array<() => void> = []
  private nextBeat = 0
  private mode: Screen = 'fight'
  private hud: Hud = {
    hp: this.hero.hp,
    max: this.hero.hp,
    wave: 1,
    kills: 0,
    gold: 0,
    dash: 0,
    fps: 0,
    ability: '',
    banner: 0,
    combo: 0,
    label: '',
    phase: 1,
    bossHp: 1,
    world: 0,
  }
  constructor(
    private canvas: HTMLCanvasElement,
    private cheats: () => Cheats,
    private onHud: (h: Hud) => void,
    private onScreen: (s: Screen) => void,
    skills: SkillSystem,
    readonly run: Run,
    carry?: RunCarry,
  ) {
    if (
      !checkProfile(run.profileId) ||
      this.state.profile !== run.profileId ||
      skills.profileId !== run.profileId ||
      (carry && (carry.profileId !== run.profileId || carry.stats.profileId !== run.profileId))
    ) {
      throw new ProfileChangedError('A futam mentési profilja megváltozott.')
    }
    this.level = run.level
    this.room = encounter(this.level, run.mode)
    this.hud.world = this.room.world
    this.stats = carry?.stats ?? new RunStats(run.profileId)
    this.drops = this.stats.drops
    this.lootBatch = new CombatLootBatch(
      this.profileId,
      (kill, loot) => this.recordLoot(kill, loot),
      () => {
        if (this.active && this.mode === 'fight') this.screen('pause')
      },
    )
    if (this.isDaily) this.trial = run.trial.mutator
    if (this.room.boss) this.hud.banner = 1.2
    this.skills = skills
    this.combat = new SkillCombat(skills, this.powers, this.hud, (before) => this.healingCue(before), () => audioSynth.play('deflect'))
    this.gear = new Phase5Combat(this.hero.gear, {
      foes: this.foes,
      player: this.player,
      attack: () => this.hero.attack,
      damage: (e, amount, crit, source, kind) => this.hit(e, amount, crit, source, kind),
      heal: (amount, pickup) => this.healFromDamage(amount, pickup),
      drawEffect: (p, label, color) => {
        this.text(p, label, color)
        this.burst(p, color, 16)
        if (label === 'Démoni Plüssmaci') {
          this.teddy.x = p.x
          this.teddy.y = p.y
          this.teddy.duration = 0.6
        }
      },
      sausage: (p) => this.sausage(p),
      bomb: (angle) => {
        const b = this.powers.launch(this.player, angle, 'normal', true)
        if (!b) return
        b.setBomb = true
        b.radius = 13
        b.ttl = 0.5
      },
      barrel: (p) => {
        const b = this.barrels.take()
        if (!b) return
        b.x = p.x
        b.y = p.y
        b.wait = 0.32
        this.text(b, 'Robbanó hordó', '#ffd07d')
      },
    })
    if (carry) {
      this.hud.hp = Math.min(this.hud.max, carry.hp)
      this.revived = carry.revived
      this.paidRevived = carry.paidRevived
      this.shardFifths = carry.shardFifths
    }
    this.canvas.inert = false
    this.ctx = canvas.getContext('2d')!
    this.controls = new TouchControls(
      canvas,
      () => getState().settings.twin,
      () => this.dash(),
      () => this.pause(),
      () => !this.active,
    )
    this.loop = new GameLoop(
      (dt) => {
        if (getState().settings.frameRate === 120) this.captureRenderPositions()
        this.step(dt)
      },
      (alpha) => this.draw(alpha),
      () =>
        this.active && this.mode === 'fight'
          ? this.slow > 0 || this.dying || this.hud.banner > 0
            ? 1
            : this.cheats().speed
          : 0,
      () => getState().settings.frameRate,
    )
    this.resize()
    window.addEventListener('resize', this.resize)
    window.addEventListener('pagehide', this.flushOnHide)
    document.addEventListener('visibilitychange', this.flushOnHide)
    let settings = getState().settings
    this.unwatchSettings = watch(() => {
      if (getState().profile !== this.profileId) {
        this.destroy()
        return
      }
      if (getSaveStatus().blocked) {
        this.freezeForRecovery()
        return
      }
      if (this.recoveryBlocked) {
        this.recoveryBlocked = false
        const deferred = this.afterRecovery.splice(0)
        for (const fn of deferred) this.whenRecovered(fn)
      }
      const next = getState().settings
      if (
        Object.keys(next).some(
          (key) => next[key as keyof typeof next] !== settings[key as keyof typeof settings],
        )
      ) {
        if (next.renderScale !== settings.renderScale) this.resizeBacking()
        if (next.frameRate !== settings.frameRate) this.interpolation.begin()
        settings = next
        this.loop.invalidate()
      }
    })

    if (this.room.boss || this.room.mini) this.player.y = this.h * 0.64
    this.spawn()
    if (this.room.boss) audioSynth.play('boss')
    if (!carry && this.state.talents[9]) this.draft()
    this.loop.start()
  }
  get profileId() {
    return this.run.profileId
  }
  private get active() {
    return !this.destroyed && !getSaveStatus().blocked && getState().profile === this.profileId
  }
  private verifyProfile() {
    return !this.destroyed && checkProfile(this.profileId) && this.active
  }
  // A recovery dialog is a hard simulation gate, including the death animation.
  // Preserve draft/summary/revive dialogs underneath it and never auto-resume combat.
  private freezeForRecovery() {
    if (this.destroyed || this.recoveryBlocked) return
    this.recoveryBlocked = true
    this.aiming = false
    this.controls.reset()
    this.canvas.inert = true
    if (this.mode === 'fight') this.screen('pause')
    this.loop.invalidate()
  }
  private whenRecovered(fn: () => void, fresh = true) {
    if (this.destroyed || getState().profile !== this.profileId) return
    if (fresh ? this.verifyProfile() : this.active) fn()
    else if (!this.destroyed && getSaveStatus().blocked && getState().profile === this.profileId)
      this.afterRecovery.push(fn)
  }
  // Normal UI navigation waits for this promise. Browser shutdown can only
  // request a best-effort drain: an async Web Lock cannot delay tab close.
  flushCombatLoot() {
    return this.lootBatch.flush()
  }
  private flushOnHide = () => {
    void this.flushCombatLoot()
  }
  destroy() {
    if (this.destroyed) return
    void this.flushCombatLoot()
    this.destroyed = true
    this.combat.cancelBurst()
    this.afterRecovery.length = 0
    this.controls.reset()
    this.canvas.inert = true
    this.controls.destroy()
    this.loop.stop()
    this.unwatchSettings()
    window.removeEventListener('resize', this.resize)
    window.removeEventListener('pagehide', this.flushOnHide)
    document.removeEventListener('visibilitychange', this.flushOnHide)
  }
  private resizeBacking() {
    const canvas = this.canvas
    const size = backingSize(
      canvas.clientWidth,
      canvas.clientHeight,
      window.devicePixelRatio || 1,
      getState().settings.renderScale,
    )
    if (canvas.width !== size.width) canvas.width = size.width
    if (canvas.height !== size.height) canvas.height = size.height
  }
  private resize = () => {
    const canvas = this.canvas
    this.resizeBacking()
    this.interpolation.begin()
    this.scale = Math.max(1, Math.min(canvas.clientWidth, canvas.clientHeight)) / 540
    const width = canvas.clientWidth / this.scale,
      height = canvas.clientHeight / this.scale
    if (!this.w) {
      this.player.x = width / 2
      this.player.y = height / 2
    } else {
      const move = (p: Point) => {
        p.x *= width / this.w
        p.y *= height / this.h
      }
      move(this.player)
      for (const e of this.foes) {
        move(e)
        move(e.origin)
        move(e.goal)
      }
      this.fading.forEach(move)
      this.arena.resize(width, height)
      for (const pool of Object.values(this.pools))
        for (let i = 0; i < pool.count; i++) move(pool.entries[i])
    }
    if (!this.w) this.arena.reset(this.room, width, height)
    this.renderer.build(this.room, width, height)
    this.w = width
    this.h = height
    this.decals.resize(width, height)
    this.powers.resize(width, height)
    this.combat.resize(width, height)
    this.controls.reset()
    this.loop.invalidate()
  }
  private screen(mode: Screen) {
    if (this.destroyed) return
    this.mode = mode
    if (mode === 'fight') {
      this.interpolation.begin()
      this.loop.wake()
    } else this.nextBeat = 0
    this.canvas.inert = mode !== 'fight' || getSaveStatus().blocked
    this.controls.reset()
    this.onHud({ ...this.hud })
    this.onScreen(mode)
  }
  pause() {
    if (this.mode !== 'fight' || this.dying) return
    // Freeze immediately; publish the pause screen after pending loot is
    // durable. On failure keep it paused so the player can retry.
    if (!this.lootBatch.pending) {
      this.screen('pause')
      return
    }
    this.mode = 'pause'
    this.nextBeat = 0
    audioSynth.setMusicPaused(true)
    this.canvas.inert = true
    this.controls.reset()
    void this.flushCombatLoot().then(() => {
      if (!this.destroyed && this.mode === 'pause') this.screen('pause')
    })
  }
  resume() {
    if (!this.verifyProfile() || this.mode !== 'pause') return
    if (!this.lootBatch.pending) this.screen('fight')
    else
      void this.flushCombatLoot().then((saved) => {
        if (saved && this.verifyProfile() && this.mode === 'pause') this.screen('fight')
      })
  }
  endEndless() {
    if (this.verifyProfile() && this.endless && this.mode === 'pause') this.finish(false, true)
  }
  dash() {
    if (!this.verifyProfile() || this.mode !== 'fight' || this.dying || this.hud.dash > 0) return
    this.dashTime = 0.15
    this.invulnerable = 0.32
    this.motion.cancel()
    this.motion.special()
    this.combat.dash(this.dx, this.dy)
    this.hud.dash = 2 * (1 - this.combat.v.dash / 100)
    audioSynth.play('dodge')
  }
  get carry() {
    return {
      profileId: this.profileId,
      hp: this.hud.hp,
      revived: this.revived,
      paidRevived: this.paidRevived,
      stats: this.stats,
      shardFifths: this.shardFifths,
    }
  }
  get expectedVictoryReward() {
    return roomVictoryReward(this.run.mode, this.hero.gear.sets[5], this.shardFifths)
  }
  get draftRoom() {
    return this.endless ? Math.max(1, this.hud.wave - 1) : this.room.room
  }
  private draft() {
    if (this.skills.begin(this.state.talents[8], this.miniReward ? 1 : 0, this.room.nightmare))
      this.screen('draft')
    else if (this.miniReward) this.finish(true)
    else if (!this.foes.length) this.spawn()
  }
  grant(id: number) {
    if (!this.verifyProfile() || this.rerollPending) return false
    const drafting = this.mode === 'draft'
    const oldCap = this.combat.shieldCap
    if (!(drafting ? this.skills.choose(id) : this.skills.grant(id))) return false
    this.combat.sync()
    this.combat.shields += this.combat.shieldCap - oldCap
    if (drafting && this.miniReward) this.finish(true)
    else if (drafting) {
      if (!this.foes.length) this.spawn()
      this.screen('fight')
    } else this.onHud({ ...this.hud })
    const card = cards[id - 1]
    this.text(this.player, card.name, card.tier === 5 ? '#ffcd32' : '#95ffb0')
    this.burst(this.player, card.tier === 5 ? '#dd70ff' : '#ffe276', card.tier === 5 ? 65 : 20)
    audioSynth.play(card.tier >= 4 ? 'ultimatum' : card.tier === 3 ? 'legendary' : 'levelup')
    return true
  }
  private rerollPending = false
  get isRerollPending() {
    return this.rerollPending
  }
  async reroll(blood: boolean) {
    if (!this.verifyProfile() || this.mode !== 'draft' || this.rerollPending || !this.skills.canReroll)
      return
    if (!blood) {
      this.rerollPending = true
      this.onHud({ ...this.hud })
      const price = goldPrice(this.draftRoom)
      const result = await economy((s) => {
        if (
          !this.active ||
          this.mode !== 'draft' ||
          !this.skills.canReroll ||
          goldPrice(this.draftRoom) !== price ||
          this.hud.hp <= 0
        )
          return rejected('stale_price')
        if (s.gold < price) return rejected('insufficient_funds')
        s.gold -= price
        return applied()
      }, this.profileId)
      if (!result.saved || !result.applied) {
        this.rerollPending = false
        if (this.active) {
          economyAudio(result, 'reroll')
          notifySaveMessage(economyNotice(result))
          this.onHud({ ...this.hud })
        }
        return
      }
      // Choice and both reroll paths remain blocked until the paid reroll is
      // applied, even if a recovery dialog temporarily suspends this room.
      this.whenRecovered(() => {
        const success = this.skills.reroll(false, this.draftRoom, this.hud.hp, price)
        if (success) economyAudio(result, 'reroll')
        if (!success)
          void economy((s) => {
            if (!this.active) return rejected('stale_profile')
            const refund = Math.min(price, MAX_CURRENCY - s.gold)
            if (!refund) return rejected('currency_cap')
            s.gold += refund
            return applied()
          }, this.profileId).then((refund) => {
            if (this.active && (!refund.saved || !refund.applied || refund.credited?.gold !== price))
              notifySaveMessage(
                'Az újrasorsolás visszatérítése nem fért teljesen a tárcába vagy nem menthető.',
              )
          })
        this.rerollPending = false
        this.onHud({ ...this.hud })
      })
      return
    } else {
      const result = this.skills.reroll(true, this.draftRoom, this.hud.hp, getState().gold)
      if (!result) {
        audioSynth.play('denied')
        return
      }
      this.hud.hp -= result.hp
      audioSynth.play('bloodReroll')
    }
    this.onHud({ ...this.hud })
  }
  trade() {
    if (!this.verifyProfile()) return
    const card = this.offer
    if (
      !this.continues ||
      this.pendingCommit ||
      this.discardedCommit ||
      this.mode !== 'won' ||
      !card ||
      this.hud.max < 2 ||
      this.skills.maxed(card.id)
    )
      return
    this.skills.hpFactor *= 0.75
    this.traded = card.name
    this.offer = undefined
    this.grant(card.id)
  }
  private spawn() {
    this.combat.startWave()
    const ids = waveIds(this.room, this.hud.wave, this.endless)
    if (ids.some((id) => enemies[id].rank === 'mini')) audioSynth.play('miniBoss')
    ids.forEach((id, i) => {
      const a = (tau * (i + 0.33)) / ids.length
      const x = ids.length === 1 ? this.w * 0.5 : this.w * (0.5 + 0.385 * Math.cos(a))
      const y = ids.length === 1 ? this.h * 0.3 : this.h * (0.5 + 0.31 * Math.sin(a))
      const e = createFoe(id, i, { x, y }, this.room, this.hud.wave, this.trial === 2)
      if (ids.length > 1 && dist(e, this.player) < 118) {
        e.x = this.w - e.x
        e.y = this.h - e.y
      }
      this.arena.resolve(e, e.r * 0.75)
      foeImage(id)
      this.foes.push(e)
    })
  }
  private burst(p: Point, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const q = this.pools.Particles.take()
      if (!q) break
      const a = Math.random() * tau,
        s = 30 + Math.random() * 180
      q.x = p.x
      q.y = p.y
      q.vx = Math.cos(a) * s
      q.vy = Math.sin(a) * s
      q.size = 2 + Math.random() * 4
      q.ttl = 0.15 + Math.random() * 0.32
      q.color = color
    }
  }
  private text(p: Point, text: string, color: string) {
    if (!getState().settings.numbers) return
    const q = this.pools.FloatingTexts.take()
    if (!q) return
    q.text = text
    q.color = color
    q.ttl = 0.72
    q.x = p.x
    q.y = p.y - 22
    q.vy = -65
  }
  private healingCue(before: number, pickup = false) {
    if (this.defenseAudio.heal(this.hud.hp - before, this.hud.max, this.time, pickup))
      audioSynth.play('heal', undefined, 0.5)
  }
  private healFromDamage(amount: number, pickup = false) {
    if (!this.active || this.hud.hp <= 0) return
    const before = this.hud.hp
    this.lifeFraction += amount
    const whole = Math.floor(this.lifeFraction)
    this.lifeFraction -= whole
    this.hud.hp = Math.min(this.hud.max, this.hud.hp + whole)
    this.healingCue(before, pickup)
  }
  private sausage(p: Point) {
    const q = this.pools.Pickups.take()
    if (!q) return false
    q.x = p.x
    q.y = p.y
    q.ttl = 0.2
    q.amount = Math.max(1, Math.ceil(this.hud.max * 0.08))
    q.sausage = true
    return true
  }
  private areaDamage(p: Point, radius: number, damage: number, source: string, crit = false) {
    audioSynth.play('explosion')
    this.burst(p, crit ? '#ff92ee' : '#ffae4c', 32)
    for (const e of this.foes)
      if (e.hp > 0 && dist(p, e) <= radius + e.r) this.hit(e, damage, crit, source, 'blast')
  }
  private explodeBomb(b: Projectile) {
    b.ttl = 0
    b.setBomb = false
    this.areaDamage(b, 82, b.damage, 'Kritikus lufi-bomba', true)
  }
  private recordDamage(dealt: number, gore: number, source?: string, direct = false) {
    const card = source ? damageCards.get(source) : undefined
    const innate = source === this.hero.skill || (!source && !direct)
    const name = card?.name ?? source ?? (direct ? this.weapon : this.hero.skill)
    const category: DamageCategory = card
      ? card.tier === 5
        ? 'evolution'
        : 'skill'
      : innate
        ? 'skill'
        : !source || source === 'Kritikus lufi-bomba' || source === this.weapon
          ? 'weapon'
          : 'other'
    this.stats.hit(dealt, name, gore, category)
  }
  private hit(
    e: Target,
    damage: number,
    crit: boolean,
    source?: string,
    kind?: DamageKind,
    direct = false,
    parts?: readonly DamagePart[],
  ) {
    if (!this.active || e.hp <= 0) return
    const gore = getState().settings.gore
    const foe = e as Foe
    const rank = enemies[e.id].rank
    const weighted = parts
      ? weightDamageParts(parts, (part) => this.gear.multiplier(e, rank !== 'normal', part.source, part.kind))
      : undefined
    damage = weighted && parts
      ? resolvedPartsAmount(parts, weighted)
      : damage * this.gear.multiplier(e, rank !== 'normal', source, kind)
    damage = this.combat.amplify(e, foe.acid > 0 ? damage * 1.5 : damage)
    if (foe.shield > 0 && !this.cheats().kill) {
      const blocked = Math.min(foe.shield, damage)
      foe.shield -= blocked
      damage -= blocked
      if (blocked > 0) audioSynth.play(foe.shield > 0 ? 'shieldHit' : 'shieldBreak')
      this.text(e, 'Pajzs −' + blocked, '#94ecff')
      if (!damage) return
    }
    const instant = this.cheats().kill
    const cap = phaseFloor(foe, this.room)
    const dealt = instant ? e.hp : Math.min(damage, e.hp - cap)
    if (dealt <= 0) return
    if (weighted)
      distributeDamage(weighted, dealt, (key, amount) => this.recordDamage(amount, gore, key))
    else this.recordDamage(dealt, gore, source, direct)
    foe.hitByPlayer = true
    e.hp -= dealt
    if (this.room.boss) this.hud.bossHp = e.hp / e.max
    this.combat.drain(dealt, crit)
    this.healFromDamage((dealt * this.hero.leech) / 100)
    foe.anim.hit(Math.atan2(e.y - this.player.y, e.x - this.player.x))
    this.text(e, crit ? dealt + '!' : String(dealt), crit ? '#ffdc37' : 'white')
    if (gore) {
      this.burst(e, gore === 2 ? '#cf1639' : '#be3555', gore === 2 ? 19 : 8)
      if (crit || (gore === 2 && e.hp <= 0)) this.decals.splat(e.x, e.y, gore)
    } else scatter(this.pools.Fragments, e, 'confetti', crit ? 7 : 3, '')
    const lethal = e.hp <= 0
    const execution = lethal && (source ? executions.has(source) : false)
    const stop = hitStopMilliseconds(crit, lethal, execution, rank !== 'normal')
    if (stop && this.cheats().speed === 1) this.loop.hitStop(stop)
    if (crit || execution) this.shake = Math.max(this.shake, execution ? 0.16 : 0.08)
    if (execution) audioSynth.play('guillotine')
    else if (crit) audioSynth.play('crit')
    else if (!lethal) audioSynth.play(gore ? 'hit' : 'confetti')
    if (!lethal) {
      this.gear.onHit(e, dealt, crit, direct)
      return
    }
    this.retireFoe(foe, gore, false)
    this.awardKill(foe)
    this.gear.onHit(e, dealt, crit, direct)
    this.gear.onKill(e)
    this.powers.death(e)
    this.combat.death(e)
  }
  private retireFoe(foe: Foe, gore: number, selfDestruct: boolean) {
    foe.anim.die(enemies[foe.id].rank !== 'normal' ? 1.06 : 0.45)
    foe.z = Math.max(0, foe.z)
    this.fading.push(foe)
    audioSynth.play(selfDestruct ? 'explosion' : gore ? 'kill' : 'confetti')
    this.decals.splat(foe.x, foe.y, gore)
    if (foe.affix === 0) this.arena.add('explosion', foe, 96, 0.86, 0.27)
  }
  private awardKill(e: Foe) {
    if (!this.active) return
    const rank = enemies[e.id].rank
    this.hud.kills++
    this.stats.kill(rank)
    switch (this.stats.combo) {
      case 3:
        audioSynth.play('combo3')
        break
      case 10:
        audioSynth.play('combo10')
        break
      case 25:
        audioSynth.play('combo25')
        break
      case 50:
        audioSynth.play('combo50')
        break
    }
    const tier = lootTier(this.state.talents[8], this.room.ultimate, rank)
    this.lootBatch.enqueue({ id: e.id, tier, x: e.x, y: e.y })
    const coin = this.pools.Pickups.take()
    if (coin) {
      coin.x = e.x
      coin.y = e.y
      coin.ttl = dist(this.player, e) <= this.combat.v.magnet ? 0 : 0.35
      coin.sausage = false
      coin.amount = Math.round(
        10 * (1 + this.state.talents[7] * 0.1) * this.combat.lootMultiplier * this.stats.gold,
      )
    }
  }
  private recordLoot(kill: CombatKill, reward: LootReward) {
    if (reward.kind === 'none') return
    this.whenRecovered(() => {
      if (reward.kind === 'converted') {
        this.stats.convertLoot(reward.credit.gold, reward.credit.shards)
        const { gold, shards } = reward.credit
        this.text(
          kill,
          gold || shards ? 'Tárgykészlet megtelt – átváltva' : 'Tárgy- és valutaplafon',
          '#ffd776',
        )
        return
      }
      this.drops.push(items[reward.id])
      if (kill.tier >= 3) {
        this.text(kill, kill.tier === 4 ? 'Ultimátum!' : 'Legendás!', '#ffd776')
        audioSynth.play(kill.tier === 4 ? 'ultimatum' : 'legendary')
      } else audioSynth.play('loot')
    }, false)
  }
  private hurt(attacker?: Target, projectile?: Point) {
    if (!this.active || this.mode !== 'fight') return
    const defense = resolveProtection(
      {
        dying: this.dying > 0,
        god: this.cheats().god,
        dashing: this.dashTime > 0,
        invulnerable: this.invulnerable > 0,
        projectile: !!projectile,
      },
      {
        evade: () =>
          this.powers.dodge(false) ||
          (this.hero.power !== 'dodge' &&
            this.hero.evasion > 0 &&
            Math.random() * 100 < this.hero.evasion),
        protected: () => this.combat.protected,
        guard: () => this.gear.guard(),
        bone: () => !!projectile && this.gear.block(projectile),
        skill: () => this.combat.block(),
      },
    )
    if (defense === 'dash' || defense === 'evade') {
      const origin = attacker ?? projectile
      const angle = origin ? Math.atan2(origin.y - this.player.y, origin.x - this.player.x) : this.angle
      if (defense === 'dash') this.powers.dodge(true)
      else {
        this.invulnerable = 0.6
        audioSynth.play('evade')
      }
      this.gear.dodge(angle)
    } else if (defense === 'guard' || defense === 'skill') this.invulnerable = 0.35
    if (defense === 'guard') audioSynth.play('parry')
    else if (defense === 'bone') audioSynth.play('boneShield')
    else if (defense === 'skill') audioSynth.play('holyShield')
    if (defense !== 'damage') return
    const depth = this.isDaily ? this.room.room : this.level
    const raw =
      Math.round((10 + Math.floor(depth / 10)) * (this.room.hell ? 1.008 ** (depth - 350) : 1)) -
      this.state.talents[10] -
      this.combat.v.skin
    const amount = Math.max(1, Math.round(raw * (1 - this.powers.armor / 100)))
    this.unhurt = false
    this.motion.hit(
      attacker
        ? Math.atan2(this.player.y - attacker.y, this.player.x - attacker.x)
        : this.angle + Math.PI,
    )
    this.hud.hp = Math.max(0, this.hud.hp - amount)
    this.text(this.player, '−' + amount, '#ff496c')
    this.invulnerable = 0.72
    this.shake = 0.16
    audioSynth.play('hurt')
    if (this.hud.hp) this.combat.retaliate(attacker)
    if (!this.hud.hp) {
      this.combat.cancelBurst()
      if (this.combat.revive()) return
      if (!this.revived && this.state.talents[11]) {
        this.revived = true
        this.hud.hp = Math.ceil(this.hud.max * 0.3)
        this.invulnerable = 2
        this.text(this.player, 'Második Esély', '#ffd776')
        audioSynth.play('revive')
      } else if (
        !this.paidRevived &&
        getState().gems >= REVIVE_PRICE &&
        !getSaveStatus().blocked &&
        getState().profile === this.profileId
      ) {
        this.aiming = false
        this.screen('revive')
        audioSynth.play('reviveOffer')
      } else if (!this.paidRevived) {
        // No offer can be made; close the run without a second confirmation.
        this.deathEffects()
        void this.finish(false)
      } else {
        // Keep the original defeat animation after the once-per-run return.
        this.deathEffects()
      }
    }
  }
  private deathEffects() {
    this.motion.die(defeatDuration)
    this.dying = 0.001
    this.aiming = false
    this.controls.reset()
    this.canvas.inert = true
    this.decals.splat(this.player.x, this.player.y, getState().settings.gore)
    this.burst(this.player, this.hero.color, 14)
    audioSynth.play('death')
  }
  async payRevive() {
    if (!this.verifyProfile() || this.mode !== 'revive' || this.revivePending || this.paidRevived)
      return false
    this.revivePending = true
    let interrupted = false
    // Recheck the latest profile and balance under the existing cross-tab lock.
    // Do not change combat state until the debit is durably committed.
    const result = await economy((s) => {
      if (!this.active) {
        interrupted = getSaveStatus().blocked
        return rejected('stale_profile')
      }
      if (this.mode !== 'revive' || this.paidRevived) return rejected('already_applied')
      if (s.gems < REVIVE_PRICE) return rejected('insufficient_funds')
      s.gems -= REVIVE_PRICE
      return applied()
    }, this.profileId)
    this.revivePending = false
    if (this.destroyed || getState().profile !== this.profileId) return false
    if (!result.saved || !result.applied) {
      if (!interrupted && !getSaveStatus().blocked) this.acceptDeath()
      return false
    }
    // A successfully committed payment belongs to this profile only. If a
    // recovery overlay opened during the await, apply the result only afterwards.
    const suspended = getSaveStatus().blocked
    this.paidRevived = true
    this.whenRecovered(() => {
      this.hud.hp = Math.ceil(this.hud.max * 0.5)
      this.invulnerable = 2.5
      this.dying = 0
      this.motion.cancel()
      this.dashTime = 0
      this.text(this.player, 'Újraéledés!', '#ffd776')
      audioSynth.play('revive')
      this.screen(suspended ? 'pause' : 'fight')
    })
    return true
  }
  acceptDeath() {
    if (!this.verifyProfile() || this.mode !== 'revive' || this.revivePending || this.paidRevived) return
    this.deathEffects()
    void this.finish(false)
  }
  private recordInto(s: Save, cleared: number, maxDps: number) {
    const r = s.records
    if (this.endless) {
      r.waves = Math.max(r.waves, cleared)
      r.maxDps = Math.max(r.maxDps, maxDps)
    }
    if (this.isDaily && r.day <= this.run.trial.day) {
      if (r.day !== this.run.trial.day) {
        r.day = this.run.trial.day
        r.daily = r.dailyDps = 0
      }
      r.daily = Math.max(r.daily, cleared)
      r.dailyDps = Math.max(r.dailyDps, maxDps)
    }
  }
  private record(cleared: number) {
    const maxDps = this.stats.maxDps
    return update((s) => {
      if (this.active) this.recordInto(s, cleared, maxDps)
    }, this.profileId)
  }
  private async finish(won: boolean, ended = false) {
    if (!this.verifyProfile() || this.mode === 'won' || this.mode === 'lost' || this.mode === 'ended')
      return
    this.combat.cancelBurst()
    this.mode = ended ? 'ended' : won ? 'won' : 'lost'
    if (won) this.healRoom()
    if (won && this.continues && this.hud.max > 1) {
      if (this.room.elite) this.offer = this.skills.offer(2, 3)
      else if (this.unhurt && (this.room.boss || this.room.mini)) this.offer = this.skills.offer(3, 4)
    }
    const cleared = this.endless ? this.hud.wave - 1 : this.room.room - (won ? 0 : 1)
    const maxDps = this.stats.maxDps
    const reward = won ? this.expectedVictoryReward : roomVictoryReward('endless', 0, this.shardFifths)
    this.shardFifths = reward.carriedFifths
    this.pendingCommit = {
      commitId: newCommitId(),
      won,
      ended,
      cleared,
      maxDps,
      reward: { gold: this.hud.gold, gems: reward.gems, shards: reward.shards },
    }
    this.commitBusy = true
    this.canvas.inert = true
    this.controls.reset()
    if (this.destroyed || getState().profile !== this.profileId) return
    await this.completeFinish(this.pendingCommit)
  }
  async retryPendingCommit() {
    if (!this.pendingCommit || this.commitBusy || !this.verifyProfile()) return false
    this.commitBusy = true
    this.screen(this.mode)
    return this.completeFinish(this.pendingCommit)
  }
  discardPendingCommit() {
    if (!this.pendingCommit || this.commitBusy || !this.verifyProfile()) return false
    this.pendingCommit = undefined
    this.discardedCommit = true
    return true
  }
  private async completeFinish(pending: PendingRunCommit): Promise<boolean> {
    const lootSaved = await this.flushCombatLoot()
    if (this.destroyed || getState().profile !== this.profileId || this.pendingCommit !== pending)
      return false
    if (!lootSaved || !this.verifyProfile()) {
      this.commitBusy = false
      if (getSaveStatus().blocked) this.whenRecovered(() => void this.retryPendingCommit())
      else this.screen(this.mode)
      return false
    }
    let credited: CurrencyReward | undefined
    let replayed = false
    let interrupted = false
    const saved = await update((s) => {
      if (!this.active) {
        interrupted = getSaveStatus().blocked
        return
      }
      replayed = Object.prototype.hasOwnProperty.call(s.runCommits, pending.commitId)
      credited = commitRunReward(s, pending, () => {
        this.recordInto(s, pending.cleared, pending.maxDps)
        if (pending.won && this.run.mode === 'campaign' && this.level <= s.unlocked)
          s.unlocked = Math.max(s.unlocked, Math.min(500, this.level + 1))
      })
    }, this.profileId)
    if (this.destroyed || getState().profile !== this.profileId || this.pendingCommit !== pending)
      return false
    if (!saved || !credited) {
      this.commitBusy = false
      // Preserve E1: a recovery gate interrupted the write; wait for explicit
      // restoration of the same profile before attempting the same receipt.
      if (interrupted || getSaveStatus().blocked)
        this.whenRecovered(() => void this.retryPendingCommit())
      else this.screen(this.mode)
      return false
    }
    this.whenRecovered(() => {
      if (this.pendingCommit !== pending) return
      this.stats.reward(credited!.gold, credited!.gems, credited!.shards)
      this.pendingCommit = undefined
      this.commitBusy = false
      if (!replayed)
        audioSynth.play(
          pending.won && this.run.mode === 'campaign' && this.level === 500
            ? 'campaignFinale'
            : pending.won && this.isDaily && this.room.room === 10
              ? 'dailyFinale'
              : pending.won || pending.ended
                ? 'victory'
                : 'defeat',
        )
      this.screen(this.mode)
    })
    return true
  }
  private healRoom() {
    this.healFromDamage(this.state.talents[6] * 2)
  }
  private advanceWave() {
    // Don't carry an uncommitted room/wave reward into the next encounter.
    if (this.lootBatch.pending) {
      if (!this.waitingForLoot) {
        this.waitingForLoot = true
        void this.flushCombatLoot().then(() => {
          this.waitingForLoot = false
        })
      }
      return
    }
    this.combat.cancelBurst()
    const before = this.hud.hp
    this.hud.hp = Math.min(this.hud.max, this.hud.hp + this.combat.v.firstAid)
    if (this.room.mini) {
      this.hud.hp = Math.min(this.hud.max, this.hud.hp + Math.ceil(this.hud.max * 0.35))
      this.healingCue(before)
      this.miniReward = true
      this.draft()
      return
    }
    this.healingCue(before)
    if (!this.endless && this.hud.wave === this.room.waves) {
      this.finish(true)
      return
    }
    if (this.endless) {
      this.record(this.hud.wave)
      this.healRoom()
      this.gear.newRoom()
      this.room = encounter(++this.level, 'endless')
      if (this.room.world !== this.hud.world) {
        this.hud.world = this.room.world
        this.arena.reset(this.room, this.w, this.h)
        this.renderer.build(this.room, this.w, this.h)
        this.decals.clear()
        this.player.x = this.w / 2
        this.player.y = this.h / 2
      }
    }
    this.hud.wave++
    audioSynth.play('wave')
    this.pools.EnemyProjectiles.count = this.pools.PlayerProjectiles.count = 0
    this.draft()
  }
  private blast = (p: Point) => {
    this.shake = 0.16
    audioSynth.play('explosion')
    this.burst(p, '#ffb526', 32)
    for (const e of this.foes)
      if (dist(p, e) <= 139 + e.r) {
        applyStun(e, 1.5)
        this.hit(e, Math.round(this.hero.attack * 3.5), false, 'Dinamit-Vérhordó', 'blast')
      }
  }
  private hazardHit = (a: Hazard) => {
    for (const e of this.foes)
      if (Math.abs(e.z) < 30 && dist(a, e) < a.r + e.r) {
        if (a.kind === 'puddle') e.acid = 0.65
        this.hit(
          e,
          this.hero.attack * (a.kind === 'puddle' ? 0.3 : 2),
          false,
          a.kind === 'puddle' ? 'Savtartály' : 'Húsdaráló Kapcsoló',
          'hazard',
        )
      }
  }
  private contact = (e?: Foe) => this.hurt(e)
  private trapContact = (kind: Danger) => {
    if (!this.gear.fireproof(kind)) this.hurt()
    return this.mode === 'fight' && !this.dying
  }
  private detonate = (e: Foe) => {
    const detonation = resolveSelfDetonation(e)
    if (!detonation) return
    // The enemy's arena hazard was armed during wind-up. This loss is not player damage.
    const gore = getState().settings.gore
    this.stats.recordBlood(detonation.lostHP, gore)
    this.burst(e, gore ? '#cf1639' : '#ffae4c', gore === 2 ? 19 : 8)
    this.retireFoe(e, gore, true)
    if (!detonation.credited) return
    this.awardKill(e)
    this.gear.onKill(e)
    this.powers.death(e)
    // New damage from a secondary effect is real; no healing for the detonation itself.
    this.combat.death(e, false)
  }
  private crumble(e: Foe, large: boolean, gore: number) {
    const pool = this.pools.Fragments
    if (!gore) {
      scatter(pool, e, 'confetti', large ? 48 : 9, '')
      return
    }
    const size = large ? 1.5 : 1
    audioSynth.play('bone')
    scatter(pool, e, 'bone', gore === 2 ? (large ? 22 : 6) : large ? 10 : 2, '', size, e.z + 15)
    scatter(pool, e, 'limb', gore === 2 ? (large ? 15 : 5) : large ? 5 : 1, '#aa3855', size, e.z + 15)
    if (gore === 2) scatter(pool, e, 'eye', large ? 4 : 1, '', size, e.z + 15)
    if (large) this.decals.splat(e.x, e.y + e.r, gore)
  }
  private departures(dt: number, gore: number) {
    for (let i = this.fading.length - 1; i >= 0; i--) {
      const e = this.fading[i],
        m = e.anim,
        previous = m.death
      m.advance(dt)
      e.z = Math.max(0, e.z - dt * 340)
      const large = enemies[e.id].rank !== 'normal'
      if (large) {
        for (let j = 0; j < detonationTimes.length; j++) {
          const marker = detonationTimes[j]
          if (previous < marker && m.death >= marker) {
            this.shake = 0.13
            audioSynth.play('explosion')
            const center = {
              x: e.x + Math.sin(j * 4) * e.r * 0.82,
              y: e.y - e.z + e.r * (0.6 - j * 0.4),
            }
            this.burst(center, '#ffb832', 24)
            scatter(this.pools.Fragments, center, 'spark', 10, '#ffe792')
            if (j === detonationTimes.length - 1) this.slow = 0.67
          }
        }
      }
      const split = large ? 0.62 : 0.14
      if (previous < split && m.death >= split) this.crumble(e, large, gore)
      if (m.death >= 1) this.fading.splice(i, 1)
    }
  }
  private defeat(dt: number, gore: number) {
    const previous = this.dying
    this.motion.advance(dt)
    this.dying = this.motion.death
    if (previous < 0.17 && this.dying >= 0.17) {
      const pool = this.pools.Fragments,
        p = this.player
      this.shake = 0.18
      switch (this.hero.power) {
        case 'dodge':
          scatter(pool, p, 'confetti', 80, '')
          break
        case 'totem':
        case 'split':
          scatter(pool, p, gore ? 'bone' : 'confetti', 18, '')
          break
        case 'palm':
          scatter(pool, p, gore ? 'tooth' : 'spark', 12, '#ffd34c')
          break
        case 'rage':
          this.burst(p, gore ? '#bf0d33' : '#ffb947', 36)
          break
        case 'plague':
          scatter(pool, p, 'bubble', 27, '')
          break
        default:
          scatter(pool, p, 'spark', 20, this.hero.color)
      }
    }
    this.shake -= dt
    this.tickParticles(dt)
    if (this.dying >= 1) this.finish(false)
  }
  private step(dt: number) {
    if (!this.active || this.mode !== 'fight') return
    const p = this.player,
      input = this.controls,
      settings = getState().settings
    if (this.hud.banner > 0) {
      this.hud.banner = Math.max(0, this.hud.banner - dt)
      return
    }
    // Keep sampling poses at 60 Hz while the encounter clock runs in slow motion.
    if (this.slow > 0 && !this.dying) {
      this.slow -= dt
      dt *= 0.45
    }
    this.decals.setBrutality(settings.gore)
    this.departures(dt, settings.gore)
    if (this.dying) {
      this.defeat(dt, settings.gore)
      return
    }
    this.stats.tick(dt)
    this.time += dt
    this.shake -= dt
    this.invulnerable -= dt
    this.hud.dash = Math.max(0, this.hud.dash - dt)
    this.dashTime -= dt
    this.cooldown -= dt
    this.motion.advance(dt)
    this.powers.advance(dt, this.hud.hp, this.hud.max)
    this.gear.tick(dt)
    this.teddy.duration -= dt
    for (let i = this.barrels.count - 1; i >= 0; i--) {
      const barrel = this.barrels.entries[i]
      if ((barrel.wait -= dt) > 0) continue
      this.areaDamage(barrel, 122, this.hero.attack * 2.3, 'Krematórium Szett')
      this.barrels.release(i)
    }
    for (const e of this.foes) e.anim.held = this.combat.freeze > 0 || e.stun > 0
    const cleared = (this.room.boss || this.room.mini) && this.foes.length === 0
    let pace = cleared
      ? 1
      : this.arena.advance(dt, this.room, p, this.trial === 1, this.trapContact, this.hazardHit)
    if (this.dying || this.mode !== 'fight') return
    if (this.foes.some((e) => e.affix === 1 && dist(e, p) < 119)) pace *= 0.55
    const movement = Math.hypot(input.x, input.y)
    if (movement && this.dashTime <= 0) {
      this.dx = input.x / movement
      this.dy = input.y / movement
    }
    const travel =
      dt *
      (this.dashTime > 0
        ? 820
        : Math.min(1, movement) * this.hero.speed * 2.35 * this.powers.pace * pace * this.gear.movement)
    const oldX = p.x,
      oldY = p.y
    p.x = bound(p.x + travel * this.dx, 27, this.w - 27)
    p.y = bound(p.y + travel * this.dy, 60, this.h - 32)
    this.arena.resolve(p, 16 * this.combat.size)
    this.motion.travel(p.x - oldX, p.y - oldY, dt, 18)
    if (this.motion.step) scatter(this.pools.Fragments, p, 'dust', 3, '')
    this.camera.x += (((this.w * 0.5 - p.x) * 32) / this.w - this.camera.x) * dt * 5
    this.camera.y += (((this.h * 0.5 - p.y) * 26) / this.h - this.camera.y) * dt * 5
    const right = input.right
    this.aiming = settings.twin && (input.mouse || !!(right.dx || right.dy))
    const firing = this.dashTime <= 0 && (settings.twin ? this.aiming : !movement)
    this.combat.advance(dt, !!movement, firing)
    let nearest: Foe | undefined
    let distance = Infinity
    const { EnemyProjectiles: bad, PlayerProjectiles: good, Pickups: coins } = this.pools
    for (const e of this.foes) {
      if (e.hp <= 0) continue
      this.gear.tickEnemy(e, dt)
      if (e.hp <= 0) continue
      const previousPhase = e.phase
      e.acid -= dt
      const speed =
        (this.trial === 0 ? 1.35 : 1) *
        (this.powers.slowed(e) ? 0.45 : 1) *
        (1 + Math.min(0.6, (this.isDaily ? this.room.room : this.level) * 0.002))
      this.ai.advance(e, p, this.room, dt, this.time, speed, this.contact, this.detonate)
      if (this.dying || this.mode !== 'fight') return
      if (this.room.mini) this.hud.phase = Math.max(this.hud.phase, e.phase)
      if (e.phase !== previousPhase) {
        this.slow = 0.54
        this.shake = 0.15
        scatter(this.pools.Fragments, e, 'spark', 14, halo[e.phase])
        audioSynth.play('boss')
      }
      if (e.anim.gesture === 'shift' && e.anim.released) {
        this.shake = 0.18
        this.burst(e, halo[e.phase], 35)
      }
      const d = dist(e, p)
      if (e.hp > 0 && e.z >= -12 && d < distance) {
        nearest = e
        distance = d
      }
      if (this.room.boss) {
        this.hud.phase = e.phase
        this.hud.bossHp = e.hp / e.max
      }
    }
    if (this.aiming)
      this.angle = input.mouse
        ? Math.atan2(
            input.my / this.scale - p.y - this.camera.y,
            input.mx / this.scale - p.x - this.camera.x,
          )
        : Math.atan2(right.dy, right.dx)
    else if (nearest) this.angle = Math.atan2(nearest.y - p.y, nearest.x - p.x)
    const motion = this.motion
    if (nearest && nearest.hp > 0 && firing) {
      const cycle = this.combat.cooldown / (this.stats.haste * this.gear.fireRate)
      const prep = Math.min(0.115, cycle * 0.31)
      if (!motion.preparing && this.cooldown <= prep && !motion.released) {
        motion.begin('shoot', prep, Math.min(0.24, cycle - prep), this.angle)
      }
      if (motion.preparing || motion.released) {
        motion.aim = this.angle
        motion.facing = Math.cos(this.angle) < 0 ? -1 : 1
      }
      if (motion.released) {
        this.combat.fire(this.angle, nearest)
        this.gear.fire(nearest)
        this.cooldown = cycle
        audioSynth.play('shot', this.shot)
      }
    } else if (motion.preparing) motion.cancel()
    if (cleared) bad.count = 0
    for (const pool of [good, bad]) {
      for (let i = pool.count - 1; i >= 0; i--) {
        const b = pool.entries[i]
        const delta = pool === bad ? dt * this.combat.projectileSpeed * (this.trial === 3 ? 1.4 : 1) : dt
        if (pool === good) this.combat.beforeMove(b)
        b.x += b.vx * delta
        b.y += b.vy * delta
        b.ttl -= delta
        b.z = Math.max(18, b.z + b.vz * delta)
        if (b.z > 18) b.vz -= 230 * delta
        const obstacle = this.arena.obstacle(b, b.z)
        if (obstacle) {
          if (pool === good) this.arena.break(obstacle, this.blast)
          if (obstacle.hp > 0 && this.defenseAudio.bounce(this.time)) audioSynth.play('obstacleBounce')
          b.ttl = 0
        } else if (pool === bad) {
          if (this.combat.intercept(b)) {
            audioSynth.play('deflect')
            b.ttl = 0
          }
          else if (delta > 0 && dist(b, p) < 21 * this.combat.size) {
            b.ttl = 0
            this.hurt(
              this.foes.find((e) => e.slot === b.owner),
              b,
            )
            if (this.dying || this.mode !== 'fight') {
              pool.release(i)
              return
            }
          }
        } else {
          if (this.combat.wall(b) && this.defenseAudio.bounce(this.time)) audioSynth.play('obstacleBounce')
          for (const e of this.foes) {
            if (b.ttl <= 0) break
            if (
              e.hp > 0 &&
              e.z >= -12 &&
              Math.abs(e.z + 18 - b.z) < e.r + 16 &&
              dist(e, b) < e.r + b.radius
            )
              b.setBomb ? this.explodeBomb(b) : this.combat.impact(b, e)
          }
        }
        if (b.ttl <= 0 || b.x < 0 || b.x > this.w || b.y < 0 || b.y > this.h) {
          if (pool === good && b.setBomb) this.explodeBomb(b)
          pool.release(i)
        }
      }
    }
    for (let i = this.foes.length - 1; i >= 0; i--) if (this.foes[i].hp <= 0) this.foes.splice(i, 1)
    for (let i = coins.count - 1; i >= 0; i--) {
      const q = coins.entries[i]
      q.ttl -= dt
      if (q.ttl <= 0) {
        const k = Math.min(1, dt * 10)
        q.x += (p.x - q.x) * k
        q.y += (p.y - q.y) * k
        if (dist(q, p) < 20 || q.ttl < -1) {
          if (q.sausage) this.gear.collectSausage(q.amount)
          else {
            this.hud.gold += q.amount
            audioSynth.play('coin')
          }
          coins.release(i)
        }
      }
    }
    this.tickParticles(dt)
    if (!this.foes.length && !coins.count && !this.fading.length && !this.barrels.count)
      this.advanceWave()
  }
  private tickParticles(dt: number) {
    advanceFragments(this.pools.Fragments, dt, getState().settings.gore, this.decals.settle)
    for (const pool of [this.pools.Particles, this.pools.FloatingTexts]) {
      for (let i = pool.count - 1; i >= 0; i--) {
        const q = pool.entries[i]
        q.x += q.vx * dt
        q.y += q.vy * dt
        q.ttl -= dt
        if (q.ttl <= 0) pool.release(i)
      }
    }
  }
  private foot = (a: Layer) => (a === 'hero' ? this.player.y + 26 : a.y + ('slot' in a ? a.r : 20))
  private depth = (a: Layer, b: Layer) => this.foot(a) - this.foot(b)
  private forRenderPositions(visit: (p: { x: number; y: number; z?: number }, generation?: number) => void) {
    visit(this.player)
    visit(this.camera)
    for (const e of this.foes) visit(e)
    for (const e of this.fading) visit(e)
    for (const pool of [...Object.values(this.pools), this.barrels])
      for (let i = 0; i < pool.count; i++) visit(pool.entries[i], pool.generationAt(i))
  }
  private captureRenderPositions() {
    this.interpolation.begin()
    this.previousVisualTime = this.time
    this.forRenderPositions((p, generation) => this.interpolation.capture(p, generation))
  }
  private draw(alpha = 1) {
    if (this.destroyed) return
    const now = performance.now()
    if (this.active && now > this.nextHud && this.mode === 'fight') {
      this.nextHud = now + 100
      this.hud.combo = this.stats.combo
      this.hud.label = this.stats.label
      this.hud.fps = this.loop.fps
      this.hud.ability = this.powers.info
      this.onHud({ ...this.hud })
    }
    const danger = lowHealthStrength(this.hud.hp, this.hud.max)
    if (this.active && this.mode === 'fight' && !document.hidden && danger) {
      if (now >= this.nextBeat) {
        audioSynth.play('heartbeat')
        this.nextBeat = now + 1040 - danger * 430
      }
    } else this.nextBeat = 0
    // Keep coordinates from the last two physics steps in the renderer only.
    // No collision/input/state mutations can observe the presentation values.
    if (alpha >= 1) {
      this.drawScene(this.time)
      return
    }
    try {
      this.forRenderPositions((p, generation) => this.interpolation.apply(p, alpha, generation))
      this.drawScene(this.previousVisualTime + (this.time - this.previousVisualTime) * alpha)
    } finally {
      this.interpolation.restore()
    }
  }
  private drawScene(time: number) {
    const c = this.ctx,
      p = this.player,
      s = getState().settings
    const ratio = backingRatio(
      this.canvas.width,
      this.canvas.height,
      this.canvas.clientWidth,
      this.canvas.clientHeight,
    )
    c.setTransform(ratio.x * this.scale, 0, 0, ratio.y * this.scale, 0, 0)
    c.fillStyle = '#42233f'
    c.fillRect(0, 0, this.w, this.h)
    if (s.shake && this.shake > 0 && s.shakeStrength) {
      const amplitude = (Math.min(7, 45 * this.shake) * s.shakeStrength) / 100
      // Visual shake is derived from presentation time, not the gameplay RNG.
      // Rendering more/less often cannot consume extra critical/loot rolls.
      c.translate(Math.sin(time * 117) * amplitude, Math.sin(time * 163 + 1.7) * amplitude)
    }
    c.translate(this.camera.x, this.camera.y)
    this.renderer.floor(c)
    this.decals.setBrutality(s.gore)
    this.decals.draw(c)
    paintFields(c, this.combat, time)
    paintGround(c, this.powers, time)
    const pools = this.pools
    const layers = this.layers
    layers.length = 0
    const hazards = this.arena.hazards
    for (let i = 0; i < hazards.count; i++) {
      const a = hazards.entries[i]
      paintZone(c, a, time)
      layers.push(a)
    }
    for (const o of this.arena.props)
      if (o.hp) {
        shadow(c, o.x, o.y + 20, o.r * 1.3)
        if (o.kind === 'switch') paintProp(c, o, this.room, time)
        else layers.push(o)
      }
    shadow(c, p.x, p.y + 26, 26 * this.powers.size)
    if (this.motion.walk > 0.1 && !this.dying)
      for (const d of [-1, 1]) {
        const weight = 0.5 + 0.5 * d * this.motion.stride
        shadow(c, p.x + d * 10 + this.motion.stride * d * 4, p.y + 27, 7 + weight * 8)
      }
    for (const e of this.fading) {
      shadow(c, e.x, e.y + e.r, e.r * (1 - e.anim.death))
      layers.push(e)
    }
    layers.push('hero')
    for (const e of this.foes) {
      if (e.affix === 1) {
        c.beginPath()
        c.arc(e.x, e.y + 16, 119, 0, tau)
        c.fillStyle = '#73edff39'
        c.fill()
        c.strokeStyle = '#cfffff'
        c.lineWidth = 2
        c.stroke()
      }
      shadow(c, e.x, e.y + e.r, e.r * shadowFactor(e.z))
      layers.push(e)
    }
    for (let i = 0; i < pools.Pickups.count; i++) {
      const q = pools.Pickups.entries[i]
      shadow(c, q.x, q.y + 17, 10)
      if (q.sausage) {
        c.strokeStyle = '#661b30'
        c.lineWidth = 12
        c.beginPath()
        c.arc(q.x, q.y - 3, 10, 0, Math.PI)
        c.stroke()
        c.strokeStyle = '#ee696e'
        c.lineWidth = 8
        c.stroke()
      } else if (this.tooth.naturalWidth) c.drawImage(this.tooth, q.x - 11, q.y - 11, 22, 22)
    }
    for (const pool of [pools.PlayerProjectiles, pools.EnemyProjectiles])
      for (let i = 0; i < pool.count; i++) {
        const b = pool.entries[i]
        shadow(c, b.x, b.y + 18, b.radius)
      }
    for (let i = 0; i < this.barrels.count; i++) {
      const b = this.barrels.entries[i]
      c.fillStyle = '#8b2332'
      c.fillRect(b.x - 13, b.y - 24, 26, 29)
      c.strokeStyle = '#ffb552'
      c.lineWidth = 3
      c.strokeRect(b.x - 13, b.y - 20, 26, 16)
    }
    if (!this.dying && (this.hero.gear.glow || this.gear.shields > 0)) {
      c.save()
      c.strokeStyle = this.hero.gear.glow ? '#ff995d' : '#f1e5c4'
      c.lineWidth = 2
      c.globalAlpha = 0.5 + 0.2 * Math.sin(time * 6)
      c.beginPath()
      c.ellipse(p.x, p.y + 16, 43, 16, 0, 0, tau)
      c.stroke()
      for (let i = 0; i < this.gear.shields; i++) {
        const angle = time * 1.8 + (i * tau) / 3
        c.fillStyle = '#fff6db'
        c.beginPath()
        c.arc(p.x + Math.cos(angle) * 41, p.y + Math.sin(angle) * 16, 5, 0, tau)
        c.fill()
      }
      c.restore()
    }
    if (this.aiming) {
      c.strokeStyle = '#ffed84'
      c.lineWidth = 3
      c.setLineDash([6, 6])
      c.beginPath()
      c.moveTo(p.x, p.y)
      c.lineTo(p.x + 145 * Math.cos(this.angle), p.y + 145 * Math.sin(this.angle))
      c.stroke()
      c.setLineDash([])
    }
    if (!this.dying) {
      c.strokeStyle = '#86ffda'
      c.lineWidth = 3
      c.beginPath()
      c.ellipse(p.x, p.y + 23, 31 * this.powers.size, 11 * this.powers.size, 0, 0, tau)
      c.stroke()
    }
    layers.sort(this.depth)
    for (const layer of layers) {
      if (layer !== 'hero') {
        if ('height' in layer) {
          if (
            layer.y > p.y + 6 &&
            layer.y - p.y < layer.height + 16 &&
            Math.abs(layer.x - p.x) < layer.r + 13
          )
            c.globalAlpha = 0.58
          paintProp(c, layer, this.room, time)
          c.globalAlpha = 1
        } else if ('age' in layer) paintHazard(c, layer, time)
        else {
          paintFoe(c, layer, s.gore)
          if (layer.hp <= 0) continue
          paintAilments(c, layer, time)
          paintStatus(c, layer, this.hero.power, time)
        }
        continue
      }
      if (this.dying) paintDefeat(c, p, this.sprites[0], this.hero.power, this.dying, s.gore)
      else paintHero(c, this.sprites, this.powers, this.motion, this.dx, this.dy)
    }
    if (this.teddy.duration > 0) {
      const t = 1 - this.teddy.duration / 0.6
      const lift = 65 * Math.sin(t * Math.PI)
      const size = 66 + 25 * Math.sin(t * Math.PI)
      const { x, y } = this.teddy
      shadow(c, x, y + 8, 24)
      if (this.plushSprite.naturalWidth) {
        c.drawImage(this.plushSprite, x - size / 2, y - size - lift, size, size)
      } else {
        c.fillStyle = '#b76089'
        c.strokeStyle = '#3a132a'
        c.lineWidth = 3
        c.beginPath()
        c.arc(x, y - lift - 22, 21, 0, tau)
        c.arc(x - 15, y - lift - 37, 10, 0, tau)
        c.arc(x + 15, y - lift - 37, 10, 0, tau)
        c.fill()
        c.stroke()
      }
    }
    paintSkills(c, this.combat, time, this.sprites[0], s.gore)
    paintPowers(c, this.powers, time, s.gore)
    for (const pool of [pools.PlayerProjectiles, pools.EnemyProjectiles]) {
      const friendly = pool === pools.PlayerProjectiles
      for (let i = 0; i < pool.count; i++) {
        const b = pool.entries[i]
        c.save()
        c.translate(0, 18 - b.z)
        if (friendly) {
          if (b.setBomb) {
            c.fillStyle = '#ff78bc'
            c.strokeStyle = '#421332'
            c.lineWidth = 2.5
            c.beginPath()
            c.ellipse(b.x, b.y, 11, 13, 0, 0, tau)
            c.fill()
            c.stroke()
          } else if (b.sourceKey) paintSkillShot(c, b, time)
          else paintShot(c, b, this.hero.power, this.hero.color, time)
          c.restore()
          continue
        }
        c.fillStyle = b.phase > 1 ? halo[b.phase] : '#e3094b'
        c.strokeStyle = '#ffb1e6'
        c.beginPath()
        c.arc(b.x, b.y, 8, 0, tau)
        c.fill()
        c.stroke()
        c.restore()
      }
    }
    this.renderer.atmosphere(c, this.room, time, this.w, this.h)
    for (let i = 0; i < pools.Particles.count; i++) {
      const q = pools.Particles.entries[i]
      c.fillStyle = q.color
      c.fillRect(q.x, q.y, q.size, q.size)
    }
    drawFragments(c, pools.Fragments, s.gore)
    c.textAlign = 'center'
    c.font = '23px "Lilita One",sans-serif'
    c.strokeStyle = '#200d21'
    for (let i = 0; i < pools.FloatingTexts.count; i++) {
      const q = pools.FloatingTexts.entries[i]
      c.fillStyle = q.color
      c.strokeText(q.text, q.x, q.y)
      c.fillText(q.text, q.x, q.y)
    }

    c.setTransform(ratio.x, 0, 0, ratio.y, 0, 0)
    this.controls.draw(c)
  }
}
