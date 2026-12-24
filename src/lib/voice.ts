export const MAX_AUDIO_SECONDS = 60
export const MAX_AUDIO_BASE64_CHARS = 3_500_000

export interface RecordedAudio {
  mimeType: string
  data: string
  durationMs: number
}

export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

export type RecordingSupport =
  | { supported: true }
  | { supported: false; reason: 'insecure' | 'no-media-devices' | 'no-media-recorder' }

export function getRecordingSupport(): RecordingSupport {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { supported: false, reason: 'no-media-devices' }
  }
  if (!window.isSecureContext) {
    return { supported: false, reason: 'insecure' }
  }
  if (typeof navigator.mediaDevices?.getUserMedia !== 'function') {
    return { supported: false, reason: 'no-media-devices' }
  }
  if (typeof MediaRecorder === 'undefined') {
    return { supported: false, reason: 'no-media-recorder' }
  }
  return { supported: true }
}

export function isRecordingSupported(): boolean {
  return getRecordingSupport().supported
}

export function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return ''
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ]
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? ''
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x2000
  let binary = ''
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize))
  }
  return btoa(binary)
}

function writeString(view: DataView, offset: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index))
  }
}

export async function blobToWav(blob: Blob): Promise<RecordedAudio> {
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) {
    throw new Error('AudioContext não disponível neste navegador.')
  }

  const context = new AudioCtx()
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer())
    const duration = Math.min(decoded.duration, MAX_AUDIO_SECONDS)
    const sampleRate = 16000
    const length = Math.max(1, Math.round(duration * sampleRate))
    const mono = new Float32Array(length)
    const channels = Math.max(1, decoded.numberOfChannels)

    for (let channel = 0; channel < channels; channel += 1) {
      const source = decoded.getChannelData(channel)
      const gain = 1 / channels
      if (decoded.sampleRate === sampleRate) {
        const count = Math.min(length, source.length)
        for (let index = 0; index < count; index += 1) {
          mono[index] += source[index] * gain
        }
        continue
      }
      const ratio = decoded.sampleRate / sampleRate
      for (let index = 0; index < length; index += 1) {
        const position = index * ratio
        const left = Math.min(Math.floor(position), source.length - 1)
        const right = Math.min(left + 1, source.length - 1)
        const fraction = position - Math.floor(position)
        const sample = source[left] + (source[right] - source[left]) * fraction
        mono[index] += sample * gain
      }
    }

    const dataSize = length * 2
    const buffer = new ArrayBuffer(44 + dataSize)
    const view = new DataView(buffer)
    writeString(view, 0, 'RIFF')
    view.setUint32(4, 36 + dataSize, true)
    writeString(view, 8, 'WAVE')
    writeString(view, 12, 'fmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, sampleRate, true)
    view.setUint32(28, sampleRate * 2, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    writeString(view, 36, 'data')
    view.setUint32(40, dataSize, true)

    for (let index = 0; index < length; index += 1) {
      const sample = Math.max(-1, Math.min(1, mono[index]))
      view.setInt16(44 + index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
    }

    return {
      mimeType: 'audio/wav',
      data: bytesToBase64(new Uint8Array(buffer)),
      durationMs: Math.round(duration * 1000),
    }
  } finally {
    await context.close()
  }
}
