import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AudioSynth } from '../src/engine/AudioSynth.ts'

function param(value = 0) {
  return {
    value,
    history: [],
    cancelScheduledValues(time) {
      this.history.push(['cancel', time])
    },
    setValueAtTime(value, time) {
      this.value = value
      this.history.push(['immediate', value, time])
    },
    setTargetAtTime(value, time) {
      this.value = value
      this.history.push(['smooth', value, time])
    },
    exponentialRampToValueAtTime(value, time) {
      this.history.push(['ramp', value, time])
    },
  }
}
function node() {
  return {
    connections: [],
    disconnected: false,
    connect(bus) {
      this.connections.push(bus)
      return bus
    },
    disconnect() {
      this.disconnected = true
    },
  }
}
function fakeAudio() {
  const sources = [],
    gainNodes = [],
    filters = [],
    jobs = new Map()
  let resumeCount = 0
  let creates = 0
  const destination = node()
  const c = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 8000,
    destination,
    async resume() {
      resumeCount++
      this.state = 'running'
      this.onstatechange?.()
    },
    createGain() {
      const gain = { ...node(), gain: param() }
      gainNodes.push(gain)
      return gain
    },
    createDynamicsCompressor() {
      return {
        ...node(),
        threshold: param(),
        knee: param(),
        ratio: param(),
        attack: param(),
        release: param(),
      }
    },
    createOscillator() {
      return source({ frequency: param(), type: 'sine' })
    },
    createBufferSource() {
      return source({ buffer: null })
    },
    createBiquadFilter() {
      const filter = { ...node(), frequency: param(), Q: param() }
      filters.push(filter)
      return filter
    },
    createBuffer(_, length) {
      const samples = new Float32Array(length)
      return { getChannelData: () => samples }
    },
  }
  function source(shape) {
    const s = {
      ...node(),
      ...shape,
      stopped: false,
      startTime: -1,
      stopTime: -1,
      start(time) {
        this.startTime = time
      },
      stop(time) {
        if (time === undefined) {
          this.stopped = true
          this.onended?.()
        } else this.stopTime = time
      },
    }
    sources.push(s)
    return s
  }
  let id = 0
  const audio = new AudioSynth(
    () => {
      creates++
      return c
    },
    {
      start(fn) {
        const i = id++
        jobs.set(i, fn)
        return i
      },
      stop(i) {
        jobs.delete(i)
      },
    },
  )
  const advance = (to) => {
    c.currentTime = to
    for (const s of sources)
      if (!s.stopped && s.stopTime <= to) {
        s.stopped = true
        s.onended?.()
      }
    for (const fn of jobs.values()) fn()
  }
  return {
    audio,
    c,
    gainNodes,
    sources,
    filters,
    jobs,
    advance,
    resumes: () => resumeCount,
    creates: () => creates,
  }
}

test('Az audio csak feloldás után indul, külön zene-, effekt- és főcsatornával', async () => {
  const f = fakeAudio()
  f.audio.setVolumes({ master: 75, music: 60, effects: 30 })
  f.audio.setScene('menu')
  assert.equal(f.audio.play('shot', 'bow'), false)
  assert.equal(f.creates(), 0)
  await Promise.all([f.audio.unlock(), f.audio.unlock()])
  assert.equal(f.creates(), 1)
  assert.equal(f.resumes(), 1)
  assert.equal(f.jobs.size, 1)
  const [master, music, effects] = f.gainNodes
  assert.equal(master.gain.value, 0.75)
  assert.deepEqual(music.connections, [master])
  assert.deepEqual(effects.connections, [master])
  const headroom = master.connections[0].connections[0]
  assert.equal(headroom.gain.value, 0.5)
  assert.equal(headroom.connections[0], f.c.destination)
  assert.ok(music.gain.value > effects.gain.value)
  f.audio.setVolumes({ music: 0, effects: 100 })
  assert.equal(f.jobs.size, 0)
  assert.equal(music.gain.value, 0)
  assert.equal(effects.gain.value, 1)
  assert.equal(f.audio.play('shot', 'gun'), true)
  f.audio.setVolumes({ effects: 0 })
  assert.equal(f.audio.play('hit'), false)
  assert.ok(f.sources.every((note) => note.disconnected))
})

test('A három zene eltér, előrepufferel és váltáskor leállítja a régi szólamot', async () => {
  const f = fakeAudio()
  await f.audio.unlock()
  const profile = (scene) => {
    const start = f.sources.length
    f.audio.setScene(scene)
    return f.sources.slice(start).map((s) => [s.type, s.frequency?.history[0]?.[1]])
  }
  const menu = profile('menu')
  const before = f.sources.length
  f.advance(0.22)
  f.advance(0.48)
  assert.ok(f.sources.length > before)
  const old = [...f.sources]
  const battle = profile('battle')
  assert.ok(old.every((s) => s.stopped || s.stopTime <= f.c.currentTime + 0.2))
  f.advance(0.69)
  assert.ok(old.every((s) => s.stopped && s.disconnected))
  const boss = profile('boss')
  assert.notDeepEqual(menu, battle)
  assert.notDeepEqual(battle, boss)
  assert.notDeepEqual(menu, boss)
  assert.equal(f.jobs.size, 1)
  f.audio.setScene('silence')
  assert.equal(f.jobs.size, 0)
  f.advance(0.9)
  assert.ok(f.sources.every((s) => s.stopped))
})

test('Elrejtés és némítás elvágja az összes szóló hangot és nem rak sorba effekteket', async () => {
  const f = fakeAudio()
  f.audio.setScene('battle')
  await f.audio.unlock()
  assert.equal(f.audio.play('boss'), true)
  f.audio.setHidden(true)
  assert.equal(f.jobs.size, 0)
  assert.ok(f.sources.every((n) => n.stopped && n.disconnected))
  assert.equal(f.audio.play('coin'), false)
  const n = f.sources.length
  f.advance(100)
  assert.equal(f.sources.length, n)
  f.audio.setHidden(false)
  assert.ok(f.sources.at(-1).startTime >= 100)
  f.audio.setMuted(true)
  assert.equal(f.gainNodes[0].gain.value, 0)
  assert.equal(f.audio.play('chest'), false)
  f.audio.setMuted(false)
  assert.equal(f.gainNodes[0].gain.value, 1)
  assert.equal(f.jobs.size, 1)
})

test('A fegyverkategóriák megkülönböztethetők, és minden jelzés tényleges hangot kelt', async () => {
  const f = fakeAudio()
  await f.audio.unlock()
  const signatures = new Set()
  for (const [i, voice] of [
    'blade',
    'blunt',
    'bow',
    'gun',
    'fire',
    'ice',
    'electric',
    'acid',
    'magic',
    'metal',
    'bomb',
    'beam',
  ].entries()) {
    f.advance(i)
    const start = f.sources.length
    const filterStart = f.filters.length
    assert.equal(f.audio.play('shot', voice), true)
    assert.equal(f.audio.play('shot', voice), false, 'Az azonos képkocka hangjai nem halmozódnak')
    const sourceSignature = f.sources.slice(start).map((s) => [s.type, s.frequency?.history[0]?.[1]])
    const filterSignature = f.filters
      .slice(filterStart)
      .map((s) => [s.type, s.frequency.history[0]?.[1]])
    signatures.add(JSON.stringify([sourceSignature, filterSignature]))
  }
  assert.equal(signatures.size, 12)
  for (const cue of [
    'click',
    'hit',
    'crit',
    'kill',
    'boss',
    'loot',
    'ultimatum',
    'chest',
    'levelup',
    'forge',
    'dodge',
    'hurt',
    'death',
    'victory',
    'defeat',
    'coin',
    'ability',
    'explosion',
    'heal',
    'revive',
    'wave',
    'purchase',
    'salvage',
    'merge',
    'bone',
    'lightning',
    'guillotine',
    'legendary',
    'heartbeat',
    'shieldHit',
    'shieldBreak',
    'boneShield',
    'holyShield',
    'evade',
    'parry',
    'deflect',
    'acidBreak',
    'crateBreak',
    'grinderSwitch',
    'obstacleBounce',
    'denied',
    'lock',
    'reroll',
    'bloodReroll',
    'equip',
    'unequip',
    'exchange',
    'curse',
    'blackHole',
    'meteor',
    'timeFreeze',
    'glitch',
    'nuke',
    'rainbow',
    'miniBoss',
    'combo3',
    'combo10',
    'combo25',
    'combo50',
    'campaignFinale',
    'dailyFinale',
    'reviveOffer',
    'confetti',
  ]) {
    f.advance(f.c.currentTime + 3)
    const start = f.sources.length
    assert.equal(f.audio.play(cue), true)
    assert.ok(f.sources.length > start, cue)
  }
  assert.ok(f.sources.filter((s) => !s.stopped).length <= 64)
})

test('A Web Audio vagy a feloldási engedély hiánya nem akadályozza a játékot', async () => {
  const absent = new AudioSynth(() => undefined)
  await absent.unlock()
  assert.equal(absent.play('shot', 'bow'), false)
  const denied = new AudioSynth(() => {
    throw new Error('Audio tiltva')
  })
  await assert.doesNotReject(() => denied.unlock())
  assert.equal(denied.play('shot'), false)
})

test('A 64 tényleges forrás korlátja, védett esés-/találatjelzések és 12 ms-os elengedés', async () => {
  const f = fakeAudio()
  await f.audio.unlock()
  for (const cue of ['rainbow', 'shot', 'hit', 'coin', 'nuke', 'loot', 'merge', 'chest', 'levelup'])
    f.audio.play(cue)
  assert.ok(f.sources.filter((s) => !s.stopped).length <= 46)
  assert.ok(f.audio.play('legendary'))
  assert.ok(f.audio.play('ultimatum'))
  const before = f.sources.length
  assert.ok(f.audio.play('hurt'))
  assert.ok(f.audio.play('telegraph', 'beam'))
  assert.ok(f.audio.play('death'))
  assert.ok(f.sources.length > before)
  for (const family of [
    'fan',
    'ring',
    'beam',
    'cleave',
    'charge',
    'leap',
    'dig',
    'pull',
    'rain',
    'burst',
  ]) {
    f.audio.play('activation', family)
    assert.ok(f.sources.filter((s) => !s.stopped).length <= 64)
  }
  // An active, lower-priority source may fade before the protected cue claims its actual slot.
  f.advance(0.001)
  f.audio.play('trapWarn', 'mechanical')
  assert.ok(f.sources.filter((s) => !s.stopped).length <= 64)
  f.advance(0.014)
  assert.ok(f.sources.filter((s) => !s.stopped).length <= 64)
  f.audio.setHidden(true)
  f.advance(1)
  assert.ok(f.sources.every((s) => s.disconnected))
})

test('10 támadáscsalád és 6 csapdahang eltérő aktiválása, amplitúdó és hallható szívverés', async () => {
  const f = fakeAudio()
  await f.audio.unlock()
  for (const [warn, trigger, families] of [
    [
      'telegraph',
      'activation',
      ['fan', 'ring', 'beam', 'cleave', 'charge', 'leap', 'dig', 'pull', 'rain', 'burst'],
    ],
    ['trapWarn', 'trapActivation', ['mechanical', 'electric', 'organic', 'liquid', 'thermal', 'arcane']],
  ]) {
    const signatures = new Set()
    for (const family of families) {
      f.advance(f.c.currentTime + 2)
      const idx = f.sources.length
      assert.equal(f.audio.play(warn, family, 0.35), true)
      assert.equal(f.audio.play(trigger, family, 0.35), true)
      signatures.add(
        JSON.stringify(
          f.sources
            .slice(idx)
            .map((s) => [s.type, s.frequency?.history[0]?.[1], s.stopTime - s.startTime]),
        ),
      )
      for (const s of f.sources.slice(idx)) assert.ok(s.connections.at(-1))
    }
    assert.equal(signatures.size, families.length)
  }
  f.advance(f.c.currentTime + 2)
  const idx = f.sources.length
  assert.ok(f.audio.play('heartbeat'))
  const pitches = f.sources
    .slice(idx)
    .filter((s) => s.frequency)
    .map((s) => s.frequency.history[0][1])
  assert.ok(pitches.some((p) => p < 90), 'Az eredeti mély szívverés megmaradt')
  assert.ok(pitches.some((p) => p >= 120 && p <= 160), 'Mobilon hallható halk felhang')
})

test('Zene szüneteltetése, fázis megőrzése, tompítás és külső felfüggesztésjelzés', async () => {
  const f = fakeAudio()
  await f.audio.resumeIfCreated()
  assert.equal(f.creates(), 0)
  await f.audio.unlock()
  f.audio.setScene('battle')
  for (let t = 0.05; t < 1; t += 0.05) f.advance(t)
  const phase = f.audio.phase
  assert.ok(phase > 1)
  f.audio.setDucked(true)
  assert.ok(f.gainNodes[1].gain.value < Math.pow(0.2, 1.3))
  f.audio.setMusicPaused(true)
  assert.equal(f.jobs.size, 0)
  f.advance(3)
  const old = f.sources.length
  f.audio.setMusicPaused(false)
  f.advance(3.3)
  assert.ok(f.audio.phase >= phase - 1)
  assert.ok(f.sources.length > old)
  let changes = 0
  const stop = f.audio.subscribeStatus(() => changes++)
  f.c.state = 'suspended'
  f.c.onstatechange()
  assert.equal(f.audio.needsResume, true)
  assert.equal(changes, 1)
  await f.audio.resumeIfCreated()
  assert.equal(f.audio.needsResume, false)
  assert.equal(changes, 2)
  stop()
  f.c.state = 'suspended'
  f.c.onstatechange()
  assert.equal(changes, 2)
})

test('Telített forráskészletben a kritikus jelzés 12 ms-os elengedés után, 65. forrás nélkül indul', async () => {
  const f = fakeAudio()
  await f.audio.unlock()
  const tone = { wave: 'triangle', from: 220, to: 200, time: 0.4, amp: 0.1 }
  for (let i = 0; i < 46; i++) assert.equal(f.audio.voice(tone, 0, false, 1), true)
  for (let i = 0; i < 18; i++) assert.equal(f.audio.voice(tone, 0, false, 4), true)
  assert.equal(f.sources.length, 64)
  f.advance(0.05)
  assert.equal(f.audio.play('hurt'), true)
  assert.equal(f.sources.length, 64, 'Az elengedés alatt sem jön létre további forrás')
  const victims = f.sources.filter((s) => s.stopTime > 0.05 && s.stopTime <= 0.063)
  assert.equal(victims.length, 2)
  f.advance(0.061)
  assert.equal(f.sources.length, 64)
  f.advance(0.063)
  assert.equal(f.sources.length, 66)
  assert.equal(f.sources.filter((s) => !s.stopped).length, 64)
  assert.ok(victims.every((s) => s.disconnected))
  assert.ok(f.sources.slice(64).some((s) => s.frequency.history[0][1] === 221))
})

test('Ismételt lövés hangmagassága ±4%-on belül változik, a 8 ütemes zenei ciklus nem ismétlődik 4 ütem után', async () => {
  const f = fakeAudio()
  await f.audio.unlock()
  const pitches = []
  for (let i = 0; i < 17; i++) {
    f.advance(i * 0.5)
    assert.equal(f.audio.play('shot', 'blunt'), true)
    pitches.push(f.sources.at(-1).frequency.history[0][1])
  }
  assert.equal(new Set(pitches).size, 17)
  assert.ok(pitches.every((p) => p >= 144 * 0.96 && p <= 144 * 1.04))
  f.audio.setScene('menu')
  for (let i = 0; i < 180; i++) f.advance(8 + i * 0.055)
  assert.ok(f.audio.phase > 32)
  assert.ok(f.sources.filter((s) => s.frequency).some((s) => s.frequency.history[0][1] > 850))
})

test('Legendás és Ultimátum jelzés védett a lövés- és érmeözönnel szemben; némítva nincs automatikus folytatási kísérlet', async () => {
  const f = fakeAudio()
  await f.audio.unlock()
  assert.ok(f.audio.play('legendary'))
  assert.ok(f.audio.play('ultimatum'))
  const fanfare = f.sources.map((s) => ({ source: s, stop: s.stopTime }))
  // Overload frequent and ordinary reward effects while the rare fanfares remain active.
  for (let i = 0; i < 8; i++) {
    f.advance(i * 0.03)
    for (const cue of ['shot', 'hit', 'coin', 'kill', 'loot', 'salvage', 'merge', 'chest'])
      f.audio.play(cue)
  }
  assert.ok(fanfare.every(({ source, stop }) => source.stopTime === stop))
  assert.ok(f.sources.filter((s) => !s.stopped).length <= 64)
  f.audio.setMuted(true)
  f.c.state = 'suspended'
  const resumes = f.resumes()
  await f.audio.resumeIfCreated()
  assert.equal(f.resumes(), resumes)
  assert.equal(f.audio.play('legendary'), false)
})

test('A háttérből függővé vált resume nem nyeli el a következő valódi gesztust', async () => {
  const f = fakeAudio()
  await f.audio.unlock()
  const resume = f.c.resume
  f.c.state = 'suspended'
  f.c.resume = () => new Promise(() => {})
  void f.audio.resumeIfCreated()
  assert.equal(f.audio.needsResume, true)
  f.c.resume = resume
  await f.audio.unlock(true)
  assert.equal(f.audio.needsResume, false)
  f.audio.setMuted(true)
  f.c.state = 'suspended'
  f.c.onstatechange()
  assert.equal(f.audio.needsResume, false, 'Némítva nem jelenik meg működésképtelen folytatógomb')
})
