import { getState } from '../store/gameStore'
let context: AudioContext | undefined
export function enableAudio() {
  if (!window.AudioContext) return
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
}
export function tone(hz: number, duration = 0.09, music = false) {
  const volume = music ? getState().settings.music : getState().settings.sound
  if (!context || !volume || context.state !== 'running') return
  const osc = context.createOscillator(),
    gain = context.createGain(),
    now = context.currentTime
  osc.type = music ? 'sine' : 'triangle'
  osc.frequency.setValueAtTime(hz, now)
  osc.frequency.exponentialRampToValueAtTime(hz * (music ? 1 : 0.4), now + duration)
  gain.gain.setValueAtTime(volume * 0.001, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain).connect(context.destination)
  osc.start(now)
  osc.stop(now + duration)
}
