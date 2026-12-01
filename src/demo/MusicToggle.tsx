import { music, useMusicState } from './music'

/**
 * Floating control for the background music. Appears once the envelope is opened.
 * Animated bars while "Perfect" plays; a calm state when muted or paused for the film.
 */
export function MusicToggle() {
  const { started, playing, userMuted, filmSound } = useMusicState()
  if (!started) return null

  const label = userMuted
    ? 'Remettre la musique'
    : filmSound
      ? 'Musique en pause pendant le film'
      : 'Couper la musique'

  return (
    <button
      type="button"
      className={`inv-music-toggle ${playing ? 'is-playing' : ''} ${filmSound && !userMuted ? 'is-film' : ''}`}
      onClick={() => music.toggle()}
      aria-pressed={!userMuted}
      aria-label={label}
      title={label}
    >
      <span className="inv-music-bars" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="inv-music-text">
        <small>Perfect · piano</small>
        <strong>{userMuted ? 'Son coupé' : filmSound ? 'Pause · film' : 'En musique'}</strong>
      </span>
    </button>
  )
}
