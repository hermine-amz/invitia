import type { ClientInvitationProps } from '../../App'
import TraditionalDemo from '../../TraditionalDemo'

/**
 * /i/priscy-jux — the « Le Sceau et la Vigne » invitation wired to the real event:
 * date and venue come from the dashboard, RSVPs are saved in Supabase and the gift
 * section shows the couple's Mobile Money details (hidden when gifts are switched off).
 */
export default function Invitation({ event, onRSVP, error, gifts }: ClientInvitationProps) {
  return <TraditionalDemo event={event} onRSVP={onRSVP} rsvpError={error} gifts={gifts ?? null} />
}
