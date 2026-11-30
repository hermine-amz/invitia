-- Invitia hardening: input bounds and consistent updated_at.
-- Run after 001_initial_schema.sql in the Supabase SQL editor.

alter table public.invitation_events
  add constraint invitation_events_title_length check (char_length(title) between 1 and 120),
  add constraint invitation_events_hosts_length check (hosts is null or char_length(hosts) <= 180),
  add constraint invitation_events_venue_name_length check (venue_name is null or char_length(venue_name) <= 160),
  add constraint invitation_events_venue_address_length check (venue_address is null or char_length(venue_address) <= 500),
  add constraint invitation_events_slug_length check (char_length(slug) between 1 and 100);

alter table public.invitation_guests
  add constraint invitation_guests_name_length check (char_length(full_name) between 1 and 120),
  add constraint invitation_guests_email_length check (email is null or char_length(email) <= 254),
  add constraint invitation_guests_phone_length check (phone is null or char_length(phone) <= 32),
  add constraint invitation_guests_message_length check (message is null or char_length(message) <= 1000);

create or replace function public.set_invitation_event_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists invitation_events_set_updated_at on public.invitation_events;
create trigger invitation_events_set_updated_at
before update on public.invitation_events
for each row execute function public.set_invitation_event_updated_at();

-- No public SELECT/UPDATE/DELETE is granted on guest responses.
-- RSVP insertion remains constrained by the RLS policy from migration 001.
