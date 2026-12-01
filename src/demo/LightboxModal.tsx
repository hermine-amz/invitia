import { useEffect } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { CouplePhoto } from './data'

interface LightboxModalProps {
  photos: CouplePhoto[]
  activeIndex: number | null
  onClose: () => void
  onChangeIndex: (nextIndex: number) => void
}

export function LightboxModal({
  photos,
  activeIndex,
  onClose,
  onChangeIndex,
}: LightboxModalProps) {
  useEffect(() => {
    if (activeIndex === null) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowRight') onChangeIndex((activeIndex + 1) % photos.length)
      if (event.key === 'ArrowLeft') onChangeIndex((activeIndex - 1 + photos.length) % photos.length)
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [activeIndex, onChangeIndex, onClose, photos.length])

  if (activeIndex === null) return null

  const current = photos[activeIndex]
  const goPrev = () => onChangeIndex((activeIndex - 1 + photos.length) % photos.length)
  const goNext = () => onChangeIndex((activeIndex + 1) % photos.length)

  return (
    <div
      className="lb-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Galerie photo — ${current.title}`}
      onClick={onClose}
    >
      <div className="lb-topbar" onClick={(e) => e.stopPropagation()}>
        <div className="lb-counter">
          <span>0{activeIndex + 1}</span>
          <i>/</i>
          <span>0{photos.length}</span>
          <em>{current.tag}</em>
        </div>
        <button type="button" className="lb-close" onClick={onClose} aria-label="Fermer la galerie">
          <X size={20} />
        </button>
      </div>

      <div className="lb-stage" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="lb-arrow lb-prev"
          onClick={goPrev}
          aria-label="Photo précédente"
        >
          <ChevronLeft size={22} />
        </button>

        <figure className="lb-figure">
          <img key={current.id} src={current.src} alt={current.alt} className="lb-image" />
          <figcaption className="lb-caption">
            <strong>{current.title}</strong>
            <p>{current.caption}</p>
          </figcaption>
        </figure>

        <button
          type="button"
          className="lb-arrow lb-next"
          onClick={goNext}
          aria-label="Photo suivante"
        >
          <ChevronRight size={22} />
        </button>
      </div>

      <div className="lb-thumbs" onClick={(e) => e.stopPropagation()}>
        {photos.map((photo, index) => (
          <button
            type="button"
            key={photo.id}
            className={`lb-thumb ${index === activeIndex ? 'is-active' : ''}`}
            onClick={() => onChangeIndex(index)}
            aria-label={`Afficher ${photo.title}`}
          >
            <img src={photo.src} alt="" style={{ objectPosition: photo.focalPoint }} />
          </button>
        ))}
      </div>
    </div>
  )
}
