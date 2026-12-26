import { PcmRecorder } from '../quickadd/pcmRecorder'

const recorder = new PcmRecorder()
let running = false

async function listenOnce(): Promise<void> {
  if (!running) return
  try {
    await recorder.start({
      silenceMs: 1800,
      onSilence: () => {
        void finishUtterance()
      }
    })
  } catch (err) {
    console.warn('[wake] mic failed:', err)
    running = false
  }
}

async function finishUtterance(): Promise<void> {
  if (recorder.state !== 'recording') return
  const samples = await recorder.stop()
  if (!samples || samples.length === 0) {
    if (running) void listenOnce()
    return
  }
  try {
    const pcm = samples.buffer.slice(samples.byteOffset, samples.byteOffset + samples.byteLength) as ArrayBuffer
    const text = (await window.ambient.quickAdd.transcribe(pcm)).trim()
    if (!running) return
    window.ambient.wake.heard(text)
  } catch (err) {
    console.warn('[wake] transcribe failed:', err)
  }
  if (running) void listenOnce()
}

window.ambient.wake.onListen((on) => {
  running = on
  if (!on) {
    recorder.cancel()
    return
  }
  if (recorder.state === 'idle') void listenOnce()
})
