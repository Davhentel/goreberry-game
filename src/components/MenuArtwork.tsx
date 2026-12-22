import { useEffect, useState } from 'react'
import { asset } from '../catalog'
import { preloadHeroViews } from '../graphics/SpriteRenderer'

type Art = 'camp' | 'title'
const renditions = {
  camp: {
    small: 1360,
    large: 2048,
    fallback: 'camp.jpg',
    sizes: '100vw',
    alt: '',
    className: 'backdrop-art',
  },
  title: {
    small: 480,
    large: 760,
    fallback: 'title.png',
    // The image is contained in both width and height, including on landscape phones.
    sizes:
      '(max-height: 520px) and (orientation: landscape) min(36vw, 37vh), (max-aspect-ratio: 4/3) min(90vw, 46vh), min(37vw, 61vh)',
    alt: 'VÉRBOGYÓ: Vidám Kis Mészárlás',
    className: 'logo',
  },
} as const

export function MenuArtwork({ kind, spotlight = false }: { kind: Art; spotlight?: boolean }) {
  const [failed, fail] = useState(false)
  const { small, large, fallback, sizes, alt, className } = renditions[kind]
  // React creates the img before inserting it beneath picture. In WebKit a
  // legacy src can start downloading before the WebP source is selected.
  // Provide a real WebP initial src too, then use the old format only on error.
  const w = typeof window === 'undefined' ? 840 : window.innerWidth
  const h = typeof window === 'undefined' ? 520 : window.innerHeight
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  const handheld = w <= 840 || (h <= 520 && w > h)
  const artWidth = kind === 'camp' ? w : w / h <= 4 / 3
    ? Math.min(w * 0.9, h * 0.46) : Math.min(w * 0.37, h * 0.61)
  const initial = handheld || artWidth * dpr <= small ? small : large
  return (
    <picture className={spotlight ? 'spotlight-art' : className}>
      {!failed && (
        <>
          {/* Keep mobile transfers bounded even on a 3× Retina landscape phone. */}
          <source
            media="(max-width: 840px), (max-height: 520px) and (orientation: landscape)"
            type="image/webp"
            srcSet={asset(`ui/${kind}-${small}.webp`)}
          />
          <source
            type="image/webp"
            srcSet={`${asset(`ui/${kind}-${small}.webp`)} ${small}w, ${asset(`ui/${kind}-${large}.webp`)} ${large}w`}
            sizes={sizes}
          />
        </>
      )}
      <img
        src={asset(failed ? `ui/${fallback}` : `ui/${kind}-${initial}.webp`)}
        alt={alt}
        data-menu-art={spotlight ? undefined : kind}
        fetchPriority={spotlight ? 'low' : 'high'}
        onError={() => fail(true)}
      />
    </picture>
  )
}

function decoded(image: HTMLImageElement, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const ready = () => {
      if (!image.complete || !image.naturalWidth || signal.aborted) return
      // An error can select the retained fallback; retry on the next load.
      void image.decode().then(resolve, () => {})
    }
    image.addEventListener('load', ready, { signal })
    ready()
  })
}

// Wait until both critical menu graphics and the front view are decoded, then
// schedule the remaining views at idle priority. Opening the character panel
// or starting battle can request them earlier, on demand.
export function useIdleHeroPreload(id: number) {
  useEffect(() => {
    const images = Array.from(
      document.querySelectorAll<HTMLImageElement>('[data-menu-art], .camp .hero img'),
    )
    const controller = new AbortController()
    const { signal } = controller
    let idle: number | undefined, timer: number | undefined
    const preload = () => {
      if (!signal.aborted) preloadHeroViews(id)
    }
    void Promise.all(images.map((image) => decoded(image, signal))).then(() => {
      if (signal.aborted) return
      if (typeof window.requestIdleCallback === 'function')
        idle = window.requestIdleCallback(preload, { timeout: 3000 })
      else timer = window.setTimeout(preload, 500)
    })
    return () => {
      controller.abort()
      if (idle !== undefined) window.cancelIdleCallback(idle)
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [id])
}
