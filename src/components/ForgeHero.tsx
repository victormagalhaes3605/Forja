import { useEffect, useRef, type CSSProperties } from 'react'
import { cn } from '../lib/utils'

const SPARKS = [
  { tx: '-66px', ty: '-34px', size: '3px', color: '#d9f99d', glow: 'rgba(163,230,53,0.85)', duration: '3.4s', delay: '-0.4s' },
  { tx: '-46px', ty: '-68px', size: '2px', color: '#bef264', glow: 'rgba(132,204,22,0.8)', duration: '2.9s', delay: '-1.7s' },
  { tx: '-26px', ty: '-54px', size: '3px', color: '#ecfccb', glow: 'rgba(190,242,100,0.85)', duration: '3.7s', delay: '-2.5s' },
  { tx: '-70px', ty: '-12px', size: '2px', color: '#fef08a', glow: 'rgba(250,204,21,0.75)', duration: '3.1s', delay: '-0.9s' },
  { tx: '-10px', ty: '-70px', size: '2px', color: '#d9f99d', glow: 'rgba(163,230,53,0.8)', duration: '3.6s', delay: '-3.2s' },
  { tx: '10px', ty: '-40px', size: '3px', color: '#bef264', glow: 'rgba(132,204,22,0.8)', duration: '2.7s', delay: '-1.2s' },
  { tx: '30px', ty: '-72px', size: '2px', color: '#ecfccb', glow: 'rgba(190,242,100,0.8)', duration: '3.3s', delay: '-2s' },
  { tx: '52px', ty: '-46px', size: '3px', color: '#d9f99d', glow: 'rgba(163,230,53,0.85)', duration: '3.8s', delay: '-0.1s' },
  { tx: '68px', ty: '-18px', size: '2px', color: '#fef08a', glow: 'rgba(250,204,21,0.7)', duration: '2.8s', delay: '-2.3s' },
  { tx: '38px', ty: '-24px', size: '2px', color: '#bef264', glow: 'rgba(132,204,22,0.8)', duration: '3.2s', delay: '-3.6s' },
  { tx: '-34px', ty: '-20px', size: '2px', color: '#d9f99d', glow: 'rgba(163,230,53,0.8)', duration: '4s', delay: '-1.5s' },
  { tx: '-58px', ty: '-50px', size: '4px', color: '#ecfccb', glow: 'rgba(190,242,100,0.9)', duration: '4.2s', delay: '-2.8s' },
]

function customStyle(values: Record<string, string>): CSSProperties {
  return values as CSSProperties
}

export function ForgeHero({
  className,
  objectPosition = '50% 54%',
  focusX = '46%',
  focusY = '61%',
}: {
  className?: string
  objectPosition?: string
  focusX?: string
  focusY?: string
}) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncPlayback = () => {
      const video = videoRef.current
      if (!video) return
      if (media.matches) {
        video.pause()
        video.currentTime = 0
      } else {
        video.play().catch(() => {})
      }
    }

    syncPlayback()
    media.addEventListener('change', syncPlayback)
    return () => media.removeEventListener('change', syncPlayback)
  }, [])

  return (
    <div
      className={cn('relative isolate overflow-hidden bg-ink-950', className)}
      style={customStyle({
        '--forge-focus-x': focusX,
        '--forge-focus-y': focusY,
      })}
      role="img"
      aria-label="Vídeo de um ferreiro forjando uma barra de metal incandescente em verde sobre uma bigorna, com faíscas e brilho na oficina escura."
    >
      <img
        src="/forja.jpg"
        alt=""
        aria-hidden="true"
        draggable={false}
        loading="eager"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition }}
      />

      <video
        ref={videoRef}
        src="/forja_video.mp4"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        tabIndex={-1}
        disablePictureInPicture
        className="pointer-events-none absolute max-w-none"
        style={{
          width: '315.79%',
          height: 'auto',
          aspectRatio: '16 / 9',
          left: '50%',
          top: focusY,
          transform: `translate(-50%, -${focusY})`,
        }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mix-blend-screen"
        style={{
          background: `radial-gradient(circle at ${focusX} ${focusY}, rgba(190, 242, 100, 0.16), transparent 36%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="forge-photo-glow pointer-events-none absolute h-[46%] w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime-400/25 blur-3xl mix-blend-screen"
        style={{ left: focusX, top: focusY }}
      />
      <div
        aria-hidden="true"
        className="forge-photo-glow-secondary pointer-events-none absolute h-[34%] w-[40%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400/20 blur-2xl mix-blend-screen"
        style={{ left: `calc(${focusX} + 7%)`, top: `calc(${focusY} + 2%)` }}
      />

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {SPARKS.map((spark, index) => (
          <span
            key={index}
            className="forge-photo-spark absolute"
            style={customStyle({
              '--tx': spark.tx,
              '--ty': spark.ty,
              '--size': spark.size,
              '--color': spark.color,
              '--glow': spark.glow,
              '--duration': spark.duration,
              '--delay': spark.delay,
            })}
          />
        ))}
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse at center, transparent 52%, rgba(8, 11, 15, 0.42) 100%)',
        }}
      />
    </div>
  )
}
