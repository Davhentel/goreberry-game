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
  assert.equal(master.connections[0].connections[0], f.c.destination)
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
  assert.ok(old.every((s) => s.stopped))
  const boss = profile('boss')
  assert.notDeepEqual(menu, battle)
  assert.notDeepEqual(battle, boss)
  assert.notDeepEqual(menu, boss)
  assert.equal(f.jobs.size, 1)
  f.audio.setScene('silence')
  assert.equal(f.jobs.size, 0)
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
  assert.equal(signatures.size, 9)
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
  ]) {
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
