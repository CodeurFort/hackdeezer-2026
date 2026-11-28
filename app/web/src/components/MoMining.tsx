import { useEffect, useRef } from 'react'

import { reducedMotion } from '../lib/nav'

/** Mo mining: a five-second loop made from his render. It holds still for reduced motion, off screen and in a hidden tab. */
export function MoMining({ className = '' }: { className?: string }) {
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const v = video.current
    if (!v || reducedMotion()) return
    let visible = true
    const sync = () => {
      if (visible && !document.hidden) void v.play().catch(() => {})
      else v.pause()
    }
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    watcher.observe(v)
    document.addEventListener('visibilitychange', sync)
    return () => {
      watcher.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  return (
    <video
      ref={video}
      className={`mo-mining ${className}`}
      autoPlay={!reducedMotion()}
      muted
      loop
      playsInline
      preload="auto"
      poster="/mo/mo-mine-poster.webp"
      role="img"
      aria-label="Mo the mole, mining a violet vein with his pickaxe"
    >
      <source src="/mo/mo-mine.webm" type="video/webm" />
      <source src="/mo/mo-mine.mp4" type="video/mp4" />
    </video>
  )
}
