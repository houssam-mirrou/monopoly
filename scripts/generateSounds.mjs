import fs from 'node:fs'
import path from 'node:path'

const SAMPLE_RATE = 22050
const OUT_DIR = path.resolve(process.cwd(), 'public', 'sounds')
fs.mkdirSync(OUT_DIR, { recursive: true })

function writeWav(filename, samples) {
  const numSamples = samples.length
  const byteLength = numSamples * 2
  const buf = Buffer.alloc(44 + byteLength)

  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + byteLength, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(SAMPLE_RATE, 24)
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(byteLength, 40)

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2)
  }

  fs.writeFileSync(path.join(OUT_DIR, filename), buf)
}

function synth(durationSec, fn) {
  const len = Math.floor(SAMPLE_RATE * durationSec)
  const out = new Float32Array(len)
  for (let i = 0; i < len; i++) {
    out[i] = fn(i / SAMPLE_RATE, durationSec, i)
  }
  return out
}

function addTone(buf, startSec, durSec, freqStart, freqEnd, amp = 0.25, wave = 'sine') {
  const startIdx = Math.floor(startSec * SAMPLE_RATE)
  const len = Math.floor(durSec * SAMPLE_RATE)
  let phase = 0
  for (let i = 0; i < len && startIdx + i < buf.length; i++) {
    const t = i / len
    const freq = freqStart + (freqEnd - freqStart) * t
    phase += (2 * Math.PI * freq) / SAMPLE_RATE
    const env = Math.min(1, i / (SAMPLE_RATE * 0.01)) * Math.pow(1 - t, 1.3)
    let v = Math.sin(phase)
    if (wave === 'triangle') v = (2 / Math.PI) * Math.asin(Math.sin(phase))
    else if (wave === 'square') v = Math.sin(phase) >= 0 ? 0.7 : -0.7
    buf[startIdx + i] += v * amp * env
  }
}

function makeLoopMusic(chords, tempoSecPerBeat, amp = 0.14) {
  const totalSec = chords.length * 4 * tempoSecPerBeat
  const buf = new Float32Array(Math.floor(SAMPLE_RATE * totalSec))
  chords.forEach((chord, cIdx) => {
    const barStart = cIdx * 4 * tempoSecPerBeat
    // Bass root on beat 1 & 3
    addTone(buf, barStart, tempoSecPerBeat * 1.4, chord[0] / 2, chord[0] / 2, amp * 0.9, 'triangle')
    addTone(buf, barStart + tempoSecPerBeat * 2, tempoSecPerBeat * 1.4, (chord[2] || chord[0]) / 2, (chord[2] || chord[0]) / 2, amp * 0.75, 'triangle')
    // Gentle chord voicings on beats 1, 2.5
    chord.forEach((f) => {
      addTone(buf, barStart, tempoSecPerBeat * 1.8, f, f, amp * 0.35, 'sine')
      addTone(buf, barStart + tempoSecPerBeat * 1.5, tempoSecPerBeat * 1.2, f, f, amp * 0.22, 'sine')
    })
  })
  // Seamless loop crossfade
  const fadeSamples = Math.floor(SAMPLE_RATE * 0.08)
  for (let i = 0; i < fadeSamples; i++) {
    const k = i / fadeSamples
    buf[i] *= k
    buf[buf.length - 1 - i] *= k
  }
  return buf
}

// Music tracks
writeWav('bgm_menu.wav', makeLoopMusic([
  [261.63, 329.63, 392.0, 493.88],
  [220.0, 261.63, 329.63, 392.0],
  [293.66, 349.23, 440.0, 523.25],
  [196.0, 246.94, 293.66, 349.23],
], 0.55, 0.14))

writeWav('bgm_lobby.wav', makeLoopMusic([
  [293.66, 369.99, 440.0, 523.25],
  [246.94, 293.66, 369.99, 440.0],
  [261.63, 329.63, 392.0, 493.88],
  [196.0, 293.66, 349.23, 440.0],
], 0.48, 0.13))

writeWav('bgm_game.wav', makeLoopMusic([
  [261.63, 329.63, 392.0],
  [349.23, 440.0, 523.25],
  [293.66, 349.23, 440.0],
  [196.0, 246.94, 392.0],
], 0.52, 0.11))

writeWav('bgm_victory.wav', makeLoopMusic([
  [261.63, 329.63, 392.0, 523.25],
  [349.23, 440.0, 523.25, 659.25],
  [392.0, 493.88, 587.33, 783.99],
  [261.63, 392.0, 523.25, 659.25],
], 0.36, 0.16))

// SFX
writeWav('dice_bounce.wav', synth(0.16, (t) => {
  const burst1 = t < 0.04 ? Math.sin(t * 2 * Math.PI * 340) * Math.exp(-t * 85) : 0
  const burst2 = t > 0.06 && t < 0.11 ? Math.sin(t * 2 * Math.PI * 290) * Math.exp(-(t - 0.06) * 75) : 0
  return (burst1 + burst2) * 0.45
}))

writeWav('car.wav', synth(0.32, (t) => {
  const env = Math.sin((t / 0.32) * Math.PI)
  const h1 = Math.sin(2 * Math.PI * (340 + 40 * Math.sin(t * 16)) * t)
  const h2 = Math.sin(2 * Math.PI * 428 * t) * 0.65
  return (h1 + h2) * 0.22 * env
}))

writeWav('rent.wav', synth(0.28, (t) => {
  const freq = t < 0.14 ? 520 : 390
  const localT = t < 0.14 ? t : t - 0.14
  return Math.sin(2 * Math.PI * freq * t) * Math.exp(-localT * 18) * 0.32
}))

writeWav('auction.wav', synth(0.35, (t) => {
  const knock = t < 0.08 ? Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 50) * 0.5 : 0
  const ding = t >= 0.06 ? Math.sin(2 * Math.PI * 880 * (t - 0.06)) * Math.exp(-(t - 0.06) * 14) * 0.35 : 0
  return knock + ding
}))

writeWav('siren.wav', synth(0.9, (t) => {
  const sweep = 680 + 240 * Math.sin(2 * Math.PI * 2.2 * t)
  const env = Math.min(1, t / 0.05) * Math.min(1, (0.9 - t) / 0.12)
  const sq = Math.sin(2 * Math.PI * sweep * t) * 0.6 + Math.sin(4 * Math.PI * sweep * t) * 0.2
  return sq * 0.24 * env
}))

writeWav('jail_door.wav', synth(0.45, (t) => {
  const noise = ((Math.sin(t * 12345.67) * 43758.5453) % 1) * Math.exp(-t * 28) * 0.35
  const thud = Math.sin(2 * Math.PI * 95 * t) * Math.exp(-t * 16) * 0.55
  const clank = t > 0.08 ? Math.sin(2 * Math.PI * 640 * (t - 0.08)) * Math.exp(-(t - 0.08) * 20) * 0.25 : 0
  return noise + thud + clank
}))

writeWav('build.wav', synth(0.28, (t) => {
  const f = t < 0.1 ? 392 : t < 0.2 ? 493.88 : 587.33
  return Math.sin(2 * Math.PI * f * t) * Math.exp(-(t % 0.1) * 18) * 0.3
}))

writeWav('hotel.wav', synth(0.45, (t) => {
  const f = t < 0.12 ? 523.25 : t < 0.24 ? 659.25 : 783.99
  return (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t)) * Math.exp(-(t % 0.12) * 10) * 0.26
}))

writeWav('bankrupt.wav', synth(0.65, (t) => {
  const freq = 220 - 110 * (t / 0.65)
  const env = Math.min(1, t / 0.04) * (1 - t / 0.65)
  return ((2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * freq * t))) * 0.32 * env
}))

// UI SFX
writeWav('ui_hover.wav', synth(0.04, (t) => Math.sin(2 * Math.PI * 920 * t) * Math.exp(-t * 95) * 0.16))
writeWav('ui_click.wav', synth(0.06, (t) => Math.sin(2 * Math.PI * 660 * t) * Math.exp(-t * 75) * 0.28))
writeWav('ui_select.wav', synth(0.14, (t) => {
  const freq = t < 0.065 ? 587.33 : 880
  return Math.sin(2 * Math.PI * freq * t) * Math.exp(-(t % 0.065) * 32) * 0.26
}))
writeWav('ui_notify.wav', synth(0.22, (t) => Math.sin(2 * Math.PI * 784 * t) * Math.exp(-t * 14) * 0.25))

console.log('Generated all audio WAV files cleanly in public/sounds/')
