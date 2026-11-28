'use client'

import { useState, useRef, useEffect } from 'react'

interface SchisciaVideoPlayerProps {
  src?: string
  poster?: string
}

export default function SchisciaVideoPlayer({
  src = '/videos/sta-schiscia.mp4',
  poster
}: SchisciaVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(true)
  const [videoLoaded, setVideoLoaded] = useState(false)
  const [showControls, setShowControls] = useState(true)

  const togglePlay = () => {
    if (!videoRef.current) return

    if (isPlaying) {
      videoRef.current.pause()
      setIsPlaying(false)
    } else {
      videoRef.current.play().then(() => {
        setIsPlaying(true)
      }).catch((err) => {
        console.warn('Autoplay error:', err)
      })
    }
  }

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!videoRef.current) return
    videoRef.current.muted = !isMuted
    setIsMuted(!isMuted)
  }

  return (
    <div className="relative mx-auto w-full max-w-[300px] sm:max-w-[320px]">
      {/* Smartphone-like Frame / Luxury Reel Card */}
      <div
        onClick={togglePlay}
        className="group relative cursor-pointer overflow-hidden rounded-[2.2rem] border-[3px] border-white/20 bg-black/60 shadow-[0_20px_50px_rgba(0,0,0,0.5)] transition-all duration-300 hover:border-gold/50 hover:shadow-[0_25px_60px_rgba(184,150,90,0.25)]"
        style={{ aspectRatio: '9/16' }}
      >
        {/* HTML5 Native Video */}
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          playsInline
          loop
          muted={isMuted}
          preload="metadata"
          onLoadedData={() => setVideoLoaded(true)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.01]"
        />

        {/* Top Header Badge */}
        <div className="pointer-events-none absolute left-0 right-0 top-0 flex items-center justify-between p-4 bg-gradient-to-b from-black/70 via-black/20 to-transparent">
          <div className="flex items-center gap-2 rounded-full bg-black/40 px-3 py-1 backdrop-blur-md border border-white/10 text-xs font-medium text-white/90">
            <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            <span>Sta Schiscia</span>
          </div>

          {/* Sound Toggle Button */}
          <button
            type="button"
            onClick={toggleMute}
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-all hover:bg-white/20 hover:scale-105"
            aria-label={isMuted ? 'Attiva audio' : 'Disattiva audio'}
          >
            {isMuted ? (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
              </svg>
            ) : (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
              </svg>
            )}
          </button>
        </div>

        {/* Center Play/Pause Overlay */}
        {!isPlaying && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 backdrop-blur-[2px] transition-all duration-300">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-plum shadow-2xl transition-transform duration-300 hover:scale-110">
              <svg className="h-8 w-8 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
            <span className="mt-3 text-xs font-semibold uppercase tracking-wider text-white/90 drop-shadow">
              Tocca per riprodurre
            </span>
          </div>
        )}

        {/* Bottom Info Gradient */}
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 pt-10 text-white">
          <div className="text-xs font-semibold text-gold-light">@giadamarinaro_nutrizione</div>
          <div className="mt-0.5 text-[0.8rem] text-white/80 line-clamp-2">
            Idee veloci per la tua schiscetta sana ed equilibrata
          </div>
        </div>
      </div>
    </div>
  )
}
