import { useEffect, useState } from 'react'

/** Live countdown to the ceremony: days, hours, minutes, seconds. */
export function Countdown({ startsAt, couple }: { startsAt: string; couple: string }) {
  const target = startsAt ? new Date(startsAt).getTime() : NaN
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (Number.isNaN(target)) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [target])

  if (Number.isNaN(target)) return null

  const left = Math.max(0, target - now)
  // The ceremony day itself (until midnight after the start) gets its own message.
  const dayAfter = target + 14 * 60 * 60 * 1000

  if (left === 0) {
    return (
      <div className="inv-countdown is-done" role="status">
        <span className="inv-countdown-label">
          {now < dayAfter ? 'C’est aujourd’hui ! Nous avons hâte de vous voir.' : `Merci d’avoir célébré avec ${couple}.`}
        </span>
      </div>
    )
  }

  const s = Math.floor(left / 1000)
  const units = [
    { value: Math.floor(s / 86400), label: s >= 2 * 86400 ? 'jours' : 'jour' },
    { value: Math.floor((s % 86400) / 3600), label: 'heures' },
    { value: Math.floor((s % 3600) / 60), label: 'minutes' },
    { value: s % 60, label: 'secondes' },
  ]

  return (
    <div className="inv-countdown" role="timer" aria-label={`Plus que ${units[0].value} jours avant la cérémonie`}>
      <span className="inv-countdown-label">Plus que</span>
      <div className="inv-countdown-units">
        {units.map((u, i) => (
          <div key={u.label} className="inv-countdown-unit">
            <strong>{i === 0 ? u.value : String(u.value).padStart(2, '0')}</strong>
            <span>{u.label}</span>
          </div>
        ))}
      </div>
      <span className="inv-countdown-label">avant le grand jour</span>
    </div>
  )
}
