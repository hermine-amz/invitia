import { supabase } from '../lib/supabase'
import { GIFT_OPERATOR_IDS, type GiftChannel, type GiftConfig, type GiftOperatorId } from './gifts'

/** Row of public.invitation_gift_settings (owner-only, see migration 004). */
export interface GiftSettingsRow {
  event_id: string
  enabled: boolean
  mtn_enabled: boolean
  mtn_number: string | null
  mtn_name: string | null
  moov_enabled: boolean
  moov_number: string | null
  moov_name: string | null
  celtiis_enabled: boolean
  celtiis_number: string | null
  celtiis_name: string | null
  whatsapp_number: string | null
}

export type GiftSettingsInput = Omit<GiftSettingsRow, 'event_id'>

const COLUMNS =
  'event_id,enabled,mtn_enabled,mtn_number,mtn_name,moov_enabled,moov_number,moov_name,celtiis_enabled,celtiis_number,celtiis_name,whatsapp_number'

/** Guests: only enabled operators of a published event with gifts switched on. */
export async function fetchPublicGiftConfig(eventId: string): Promise<GiftConfig | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('get_event_gift_options', { p_event_id: eventId })
  if (error || !Array.isArray(data) || data.length === 0) return null
  const rows = data as { operator: string; phone: string; account_name: string; whatsapp_number: string | null }[]
  const channels: GiftChannel[] = rows
    .filter((r) => (GIFT_OPERATOR_IDS as string[]).includes(r.operator))
    .map((r) => ({ operator: r.operator as GiftOperatorId, phone: r.phone, accountName: r.account_name }))
  return channels.length ? { channels, whatsappNumber: rows[0].whatsapp_number } : null
}

/** Dashboard (event owner): current settings, or null when none were saved yet. */
export async function loadGiftSettings(eventId: string) {
  if (!supabase) return { data: null, error: 'Supabase n’est pas configuré.' }
  const { data, error } = await supabase
    .from('invitation_gift_settings')
    .select(COLUMNS)
    .eq('event_id', eventId)
    .maybeSingle()
  return { data: (data as GiftSettingsRow | null) ?? null, error: error?.message ?? null }
}

export async function saveGiftSettings(eventId: string, input: GiftSettingsInput) {
  if (!supabase) return { error: 'Supabase n’est pas configuré.' }
  const { error } = await supabase
    .from('invitation_gift_settings')
    .upsert({ event_id: eventId, ...input }, { onConflict: 'event_id' })
  return { error: error ? friendlyError(error.message) : null }
}

export async function deleteGiftSettings(eventId: string) {
  if (!supabase) return { error: 'Supabase n’est pas configuré.' }
  const { error } = await supabase.from('invitation_gift_settings').delete().eq('event_id', eventId)
  return { error: error?.message ?? null }
}

/** Database constraint names → messages the couple can act on. */
function friendlyError(message: string) {
  if (/gift_at_least_one_operator/.test(message)) return 'Activez au moins un opérateur pour proposer les cadeaux.'
  if (/_complete/.test(message)) return 'Chaque opérateur activé doit avoir un numéro et un « Nom à trouver ».'
  if (/_number_format/.test(message)) return 'Un numéro n’est pas valide (8 à 15 chiffres).'
  if (/_name_length/.test(message)) return 'Le « Nom à trouver » doit contenir entre 2 et 80 caractères.'
  if (/row-level security|permission denied/i.test(message))
    return 'Vous n’avez pas l’autorisation de modifier les cadeaux de cet événement.'
  return 'Enregistrement impossible : ' + message
}
