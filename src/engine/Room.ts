import { asset, worldIndex } from '../catalog'
import { getState, stats, update, type Cheats } from '../store/gameStore'
import { picture, sprite, paintHero, loadHero, foeImage } from '../graphics/SpriteRenderer'
import { TouchControls } from './TouchControls'
import { createPools } from './ObjectPool'
import { DecalCanvas } from './DecalCanvas'
import { GameLoop } from './GameLoop'
import { SkillSystem, cards } from './SkillSystem'
import { SkillCombat } from './SkillCombat'
import { paintFields, paintSkills, paintSkillShot, paintAilments } from '../graphics/SkillEffects'
import { tone } from './Audio'

import { HeroPowers, ailments, dist, type Target, type Point } from './HeroPowers'
import { paintDefeat, paintGround, paintPowers, paintShot, paintStatus } from '../graphics/HeroEffects'

type Foe = Target & {
  shot: number
  image: HTMLImageElement
}
export type Hud = {
  hp: number
  max: number
  wave: number
  kills: number
  gold: number
  dash: number
  fps: number
  ability: string
}
export type Screen = 'fight' | 'pause' | 'draft' | 'won' | 'lost'
const bound = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const tau = Math.PI * 2
export class Room {
  private ctx: CanvasRenderingContext2D
  private controls: TouchControls
  private pools = createPools()
  private decals = new DecalCanvas(1, 1)
  private loop: GameLoop
  private state = getState()
  private hero = stats(this.state)
  private sprites = loadHero(this.state.hero)
  private level = this.state.level
  private world = worldIndex(this.level)
  private floor = picture(asset('biomes/' + (this.world + 1) + '.png'))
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
  private flash = 0
  private dying = 0
  private powers = new HeroPowers({
    hero: this.hero,
    player: this.player,
    foes: this.foes,
    pools: this.pools,
    damage: (enemy, amount, crit) => this.hit(enemy, amount, crit),
    announce: (title) => {
      this.text(this.player, title, this.hero.color)
      this.burst(this.player, this.hero.color, 12)
      if (this.powers.beast) this.shake = 0.23
      tone(950, 0.16)
    },
    wall: (point) => {
      this.decals.splat(point.x, point.y, getState().settings.gore)
      this.shake = 0.12
    },
  })
  readonly skills: SkillSystem
  private combat: SkillCombat
  private revived = false
  private note = 0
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
  }
  constructor(
    private canvas: HTMLCanvasElement,
    private cheats: () => Cheats,
    private onHud: (h: Hud) => void,
    private onScreen: (s: Screen) => void,
    skills: SkillSystem,
    bossOnly = false,
    carry?: { hp: number; revived: boolean },
  ) {
    this.skills = skills
    this.combat = new SkillCombat(skills, this.powers, this.hud)
    if (carry) {
      this.hud.hp = carry.hp
      this.revived = carry.revived
    }
    this.canvas.inert = false
    this.ctx = canvas.getContext('2d')!
    this.controls = new TouchControls(
      canvas,
      () => getState().settings.twin,
      () => this.dash(),
      () => this.pause(),
    )
    this.loop = new GameLoop(
      (dt) => this.step(dt),
      () => this.draw(),
      () => (this.mode === 'fight' ? (this.dying ? 1 : this.cheats().speed) : 0),
    )
    this.resize()
    window.addEventListener('resize', this.resize)
    if (bossOnly) this.hud.wave = 3
    this.spawn()
    if (!carry && this.state.talents[9]) this.draft()
    this.loop.start()
  }
  destroy() {
    this.controls.destroy()
    this.loop.stop()
    window.removeEventListener('resize', this.resize)
  }
  private resize = () => {
    const canvas = this.canvas
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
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
      this.foes.forEach(move)
      for (const pool of Object.values(this.pools))
        for (let i = 0; i < pool.count; i++) move(pool.entries[i])
    }
    this.w = width
    this.h = height
    this.decals.resize(width, height)
    this.powers.resize(width, height)
    this.combat.resize(width, height)
    this.controls.reset()
  }
  private screen(mode: Screen) {
    this.mode = mode
    this.canvas.inert = mode !== 'fight'
    this.controls.reset()
    this.onHud({ ...this.hud })
    this.onScreen(mode)
  }
  pause() {
    if (this.mode === 'fight' && !this.dying) this.screen('pause')
  }
  resume() {
    if (this.mode === 'pause') this.screen('fight')
  }
  dash() {
    if (this.mode !== 'fight' || this.dying || this.hud.dash > 0) return
    this.dashTime = 0.15
    this.invulnerable = 0.32
    this.combat.dash(this.dx, this.dy)
    this.hud.dash = 2 * (1 - this.combat.v.dash / 100)
    tone(340)
  }
  get carry() {
    return { hp: this.hud.hp, revived: this.revived }
  }
  private draft() {
    if (this.skills.begin(!!this.state.talents[8])) this.screen('draft')
    else if (!this.foes.length) this.spawn()
  }
  grant(id: number) {
    const drafting = this.mode === 'draft'
    const oldCap = this.combat.shieldCap
    if (!(drafting ? this.skills.choose(id) : this.skills.grant(id))) return false
    this.combat.sync()
    this.combat.shields += this.combat.shieldCap - oldCap
    if (drafting) {
      if (!this.foes.length) this.spawn()
      this.screen('fight')
    } else this.onHud({ ...this.hud })
    const card = cards[id - 1]
    this.text(this.player, card.name, card.tier === 5 ? '#ffcd32' : '#95ffb0')
    this.burst(this.player, card.tier === 5 ? '#dd70ff' : '#ffe276', card.tier === 5 ? 65 : 20)
    tone(card.tier === 5 ? 1175 : 784, 0.25)
    return true
  }
  reroll(blood: boolean) {
    if (this.mode !== 'draft') return
    const cost = this.skills.reroll(blood, this.level, this.hud.hp, getState().gold)
    if (!cost) return
    if (cost.gold)
      update((s) => {
        s.gold -= cost.gold
      })
    this.hud.hp -= cost.hp
    this.onHud({ ...this.hud })
  }
  private spawn() {
    this.combat.startWave()
    const boss = this.level % 10 === 0 && this.hud.wave === 3
    const count = boss ? 1 : 3 + this.hud.wave
    for (let i = 0; i < count; i++) {
      const a = (tau * (i + 0.33)) / count
      const x = this.w * (0.5 + 0.39 * Math.cos(a)),
        y = this.h * (0.5 + 0.33 * Math.sin(a))
      const id = boss ? 32 + this.world : (this.level - 1 + this.hud.wave * 4 - 4 + i) % 32
      const hp = Math.round((boss ? 360 : 40 + this.hud.wave * 5) * (1 + (this.level - 1) * 0.025))
      this.foes.push({
        ...ailments(),
        slot: i,
        x,
        y,
        hp,
        max: hp,
        id,
        r: boss ? 46 : 21,
        shot: 1.6 + i * 0.6,
        image: foeImage(id),
        flash: 0,
      })
    }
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
  private hit(e: Target, damage: number, crit: boolean) {
    if (e.hp <= 0) return
    const gore = getState().settings.gore
    damage = this.combat.amplify(e, damage)
    const dealt = this.cheats().kill ? e.hp : Math.min(damage, e.hp)
    e.hp -= dealt
    this.combat.drain(dealt, crit)
    this.hud.hp = Math.min(this.hud.max, this.hud.hp + Math.floor((dealt * this.hero.leech) / 100))
    e.flash = 0.07
    this.text(e, crit ? damage + '!' : String(damage), crit ? '#ffdc37' : 'white')
    this.burst(e, gore ? '#cf1639' : '#ffaeed', 6 + gore * 5)
    if (crit) this.shake = 0.08
    if (e.hp > 0) return
    tone(120)
    this.decals.splat(e.x, e.y, gore)
    this.hud.kills++
    this.hud.hp = Math.min(this.hud.max, this.hud.hp + this.state.talents[6] * 2)
    update((s) => s.journal[e.id]++)
    const coin = this.pools.Pickups.take()
    if (coin) {
      coin.x = e.x
      coin.y = e.y
      coin.ttl = dist(this.player, e) <= this.combat.v.magnet ? 0 : 0.35
      coin.amount = Math.round((10 + this.state.talents[7]) * this.combat.lootMultiplier)
    }
    this.powers.death(e)
    this.combat.death(e)
  }
  private hurt(attacker?: Target) {
    if (this.cheats().god) return
    if (this.dashTime > 0) {
      this.powers.dodge(true)
      return
    }
    if (this.invulnerable > 0) return
    if (this.powers.dodge(false)) {
      this.invulnerable = 0.6
      return
    }
    if (this.combat.block()) {
      this.invulnerable = 0.35
      return
    }
    const raw = 10 + Math.floor(this.level / 10) - this.state.talents[10] - this.combat.v.skin
    const amount = Math.max(1, Math.round(raw * (1 - this.powers.armor / 100)))
    this.flash = 0.13
    this.hud.hp = Math.max(0, this.hud.hp - amount)
    this.text(this.player, '−' + amount, '#ff496c')
    this.invulnerable = 0.72
    this.shake = 0.16
    tone(84, 0.22)
    if (this.hud.hp) this.combat.retaliate(attacker)
    if (!this.hud.hp) {
      if (this.combat.revive()) return
      if (!this.revived && this.state.talents[11]) {
        this.revived = true
        this.hud.hp = Math.ceil(this.hud.max * 0.3)
      } else {
        this.dying = 0.001
        this.aiming = false
        this.controls.reset()
        this.canvas.inert = true
        this.decals.splat(this.player.x, this.player.y, getState().settings.gore)
        this.burst(this.player, this.hero.color, 58)
        tone(155, 0.75)
      }
    }
  }
  private finish(won: boolean) {
    const reward = this.hud.gold
    update((s) => {
      s.gold += reward
      if (won) {
        s.shards += 2 + s.talents[8]
        s.gems++
        s.unlocked = Math.max(s.unlocked, Math.min(500, this.level + 1))
      }
    })
    this.screen(won ? 'won' : 'lost')
  }
  private step(dt: number) {
    if (this.mode !== 'fight') return
    if (this.dying) {
      this.dying += dt / 1.45
      this.flash -= dt
      this.shake -= dt
      this.tickParticles(dt)
      if (this.dying >= 1) {
        this.dying = 1
        this.finish(false)
      }
      return
    }
    const p = this.player,
      input = this.controls,
      settings = getState().settings
    this.time += dt
    this.shake -= dt
    this.invulnerable -= dt
    this.hud.dash = Math.max(0, this.hud.dash - dt)
    this.dashTime -= dt
    this.cooldown -= dt
    this.flash -= dt
    this.powers.advance(dt, this.hud.hp, this.hud.max)
    const movement = Math.hypot(input.x, input.y)
    if (movement && this.dashTime <= 0) {
      this.dx = input.x / movement
      this.dy = input.y / movement
    }
    const travel =
      dt * (this.dashTime > 0 ? 820 : Math.min(1, movement) * this.hero.speed * 2.35 * this.powers.pace)
    p.x = bound(p.x + travel * this.dx, 27, this.w - 27)
    p.y = bound(p.y + travel * this.dy, 60, this.h - 32)
    const right = input.right
    this.aiming = settings.twin && (input.mouse || !!(right.dx || right.dy))
    const firing = this.dashTime <= 0 && (settings.twin ? this.aiming : !movement)
    this.combat.advance(dt, !!movement, firing)
    let nearest: Foe | undefined
    let distance = Infinity
    const { EnemyProjectiles: bad, PlayerProjectiles: good, Pickups: coins } = this.pools
    for (const e of this.foes) {
      if (e.hp <= 0) continue
      const d = dist(e, p) || 1
      const a = Math.atan2(p.y - e.y, p.x - e.x)
      if (d < distance) {
        distance = d
        nearest = e
      }
      e.flash -= dt
      if (this.combat.freeze > 0 || e.stun > 0) continue
      e.shot -= dt
      if (d > e.r + 16 * this.combat.size) {
        const speed =
          (32 + this.hud.wave * 5 + Math.min(40, this.level * 0.2)) *
          dt *
          (e.root > 0 ? 0 : 1) *
          (e.slow > 0 ? 1 - e.slowFactor / 100 : 1) *
          (this.powers.slowed(e) ? 0.45 : 1)
        e.x += Math.cos(a) * speed
        e.y += Math.sin(a) * speed
      } else {
        this.hurt(e)
        if (this.mode !== 'fight' || this.dying) return
      }
      if (e.hp > 0 && e.shot <= 0) {
        const b = bad.take()
        if (b) {
          b.x = e.x
          b.y = e.y
          b.vx = Math.cos(a) * 135
          b.vy = Math.sin(a) * 135
          b.owner = e.slot
          b.ttl = 6
        }
        e.shot = e.id >= 32 ? 0.6 : 3.1
      }
    }
    if (this.aiming)
      this.angle = input.mouse
        ? Math.atan2(input.my / this.scale - p.y, input.mx / this.scale - p.x)
        : Math.atan2(right.dy, right.dx)
    else if (nearest) this.angle = Math.atan2(nearest.y - p.y, nearest.x - p.x)
    if (nearest && nearest.hp > 0 && this.cooldown <= 0 && firing) {
      this.combat.fire(this.angle, nearest)
      this.cooldown = this.combat.cooldown
      tone(580)
    }
    for (const pool of [good, bad]) {
      for (let i = pool.count - 1; i >= 0; i--) {
        const b = pool.entries[i]
        const delta = pool === bad ? dt * this.combat.projectileSpeed : dt
        if (pool === good) this.combat.beforeMove(b)
        b.x += b.vx * delta
        b.y += b.vy * delta
        b.ttl -= delta
        if (pool === bad) {
          if (this.combat.intercept(b)) b.ttl = 0
          else if (delta > 0 && dist(b, p) < 21 * this.combat.size) {
            b.ttl = 0
            this.hurt(this.foes.find((e) => e.slot === b.owner))
            if (this.dying) return
          }
        } else {
          this.combat.wall(b)
          for (const e of this.foes) {
            if (b.ttl <= 0) break
            if (e.hp > 0 && dist(e, b) < e.r + b.radius) this.combat.impact(b, e)
          }
        }
        if (b.ttl <= 0 || b.x < 0 || b.x > this.w || b.y < 0 || b.y > this.h) pool.release(i)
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
          this.hud.gold += q.amount
          coins.release(i)
        }
      }
    }
    this.tickParticles(dt)
    if (!this.foes.length && !coins.count) {
      this.hud.hp = Math.min(this.hud.max, this.hud.hp + this.combat.v.firstAid)
      if (this.hud.wave === 3) this.finish(true)
      else {
        this.hud.wave++
        bad.count = good.count = 0
        this.draft()
      }
    }
  }
  private tickParticles(dt: number) {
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
  private draw() {
    const c = this.ctx,
      p = this.player,
      s = getState().settings
    const ratio = this.canvas.width / this.canvas.clientWidth
    const now = performance.now()
    if (now > this.nextHud && this.mode === 'fight') {
      this.nextHud = now + 100
      this.hud.fps = this.loop.fps
      this.hud.ability = this.powers.info
      this.onHud({ ...this.hud })
    }
    if (this.time > this.note * 0.38 && this.mode === 'fight') {
      tone([110, 165, 220, 165, 131, 196, 262, 196][this.note % 8], 0.44, true)
      this.note = Math.floor(this.time / 0.38) + 1
    }
    c.setTransform(ratio * this.scale, 0, 0, ratio * this.scale, 0, 0)
    c.fillStyle = '#42233f'
    c.fillRect(0, 0, this.w, this.h)
    if (s.shake && this.shake > 0) c.translate(Math.random() * 8 - 4, Math.random() * 8 - 4)
    if (this.floor.naturalWidth) c.drawImage(this.floor, -6, -6, this.w + 12, this.h + 12)
    c.fillStyle = '#15082870'
    c.fillRect(0, 0, this.w, this.h)
    if (s.gore) this.decals.draw(c)
    else this.decals.clear()
    paintFields(c, this.combat, this.time)
    paintGround(c, this.powers, this.time)
    const pools = this.pools
    for (let i = 0; i < pools.Pickups.count; i++) {
      const q = pools.Pickups.entries[i]
      if (this.tooth.naturalWidth) c.drawImage(this.tooth, q.x - 11, q.y - 11, 22, 22)
    }
    for (const e of this.foes) {
      if (e.flash > 0) c.globalAlpha = 0.55
      sprite(c, e.image, e.x, e.y, e.r * 2.7, this.time + e.id, p.x < e.x)
      c.globalAlpha = 1
      paintAilments(c, e, this.time)
      paintStatus(c, e, this.hero.power, this.time)
      c.fillStyle = '#260c1c'
      c.fillRect(e.x - e.r, e.y - e.r * 1.6, e.r * 2, 6)
      c.fillStyle = '#ff394b'
      c.fillRect(e.x - e.r + 1, e.y - e.r * 1.6 + 1, ((2 * e.r - 2) * e.hp) / e.max, 4)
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
    const moving = !!(this.controls.x || this.controls.y)
    paintHero(
      c,
      this.sprites,
      this.powers,
      this.time,
      moving,
      this.dx,
      this.dy,
      this.angle,
      this.flash,
      this.dying,
    )
    paintSkills(c, this.combat, this.time, this.sprites[0], s.gore)
    paintPowers(c, this.powers, this.time, s.gore)
    for (const pool of [pools.PlayerProjectiles, pools.EnemyProjectiles]) {
      const friendly = pool === pools.PlayerProjectiles
      for (let i = 0; i < pool.count; i++) {
        const b = pool.entries[i]
        if (friendly) {
          if (b.source) paintSkillShot(c, b, this.time)
          else paintShot(c, b, this.hero.power, this.hero.color, this.time)
          continue
        }
        c.fillStyle = '#e3094b'
        c.strokeStyle = '#ffb1e6'
        c.beginPath()
        c.arc(b.x, b.y, 8, 0, tau)
        c.fill()
        c.stroke()
      }
    }
    for (let i = 0; i < pools.Particles.count; i++) {
      const q = pools.Particles.entries[i]
      c.fillStyle = q.color
      c.fillRect(q.x, q.y, q.size, q.size)
    }
    c.textAlign = 'center'
    c.font = '23px "Lilita One",sans-serif'
    c.strokeStyle = '#200d21'
    for (let i = 0; i < pools.FloatingTexts.count; i++) {
      const q = pools.FloatingTexts.entries[i]
      c.fillStyle = q.color
      c.strokeText(q.text, q.x, q.y)
      c.fillText(q.text, q.x, q.y)
    }
    if (this.dying) paintDefeat(c, p, this.hero.power, this.dying, s.gore)
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    this.controls.draw(c)
  }
}
