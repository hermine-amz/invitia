import { supabase } from '../lib/supabase'

/** What the couple sees on /suivi/:token (see migration 005, get_couple_rsvps). */
export interface CoupleGuest {
  id: string
  full_name: string
  attendance: 'yes' | 'no' | 'maybe'
  party_size: number | null
  message: string | null
  created_at: string
}

export interface CoupleView {
  event: {
    title: string
    hosts: string | null
    event_date: string | null
    venue_name: string | null
    slug: string
    status: string
  }
  guests: CoupleGuest[]
}

const NOT_CONFIGURED = 'Supabase n’est pas configuré.'

/** 32 URL-safe random characters (192 bits): impossible to guess. */
function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export const shareUrl = (token: string) => `${window.location.origin}/suivi/${token}`

/** Dashboard (event owner): the current link token, or null when none is active. */
export async function loadShareToken(eventId: string) {
  if (!supabase) return { token: null, error: NOT_CONFIGURED }
  const { data, error } = await supabase
    .from('invitation_share_links')
    .select('token')
    .eq('event_id', eventId)
    .maybeSingle()
  return { token: (data as { token: string } | null)?.token ?? null, error: error ? friendly(error.message) : null }
}

/** Creates the link, or replaces it (the previous link stops working immediately). */
export async function createOrRenewShareToken(eventId: string) {
  if (!supabase) return { token: null, error: NOT_CONFIGURED }
  const token = newToken()
  const { error } = await supabase
    .from('invitation_share_links')
    .upsert({ event_id: eventId, token }, { onConflict: 'event_id' })
  return error ? { token: null, error: friendly(error.message) } : { token, error: null }
}

export async function disableShareToken(eventId: string) {
  if (!supabase) return { error: NOT_CONFIGURED }
  const { error } = await supabase.from('invitation_share_links').delete().eq('event_id', eventId)
  return { error: error ? friendly(error.message) : null }
}

/** Couple: answers for a link, or null when the link is unknown / was changed / switched off. */
export async function fetchCoupleView(token: string): Promise<{ view: CoupleView | null; error: string | null }> {
  if (!supabase) return { view: null, error: NOT_CONFIGURED }
  const { data, error } = await supabase.rpc('get_couple_rsvps', { p_token: token })
  if (error) return { view: null, error: friendly(error.message) }
  return { view: (data as CoupleView | null) ?? null, error: null }
}

function friendly(message: string) {
  if (/invitation_share_links|get_couple_rsvps|schema cache|does not exist/i.test(message))
    return 'Le suivi des mariés n’est pas encore activé : appliquez la migration 005_couple_share_links.sql dans Supabase.'
  if (/row-level security|permission/i.test(message)) return 'Vous n’avez pas accès à cet événement.'
  return 'Une erreur est survenue. Réessayez dans quelques instants.'
}
