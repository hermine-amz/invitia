-- Invitia: « Suivi des mariés » — a private, read-only link to follow RSVPs live.
--
-- The event owner creates a secret link per event and sends it to the couple. Whoever opens
-- the link sees the event's answers (name, response, party size, message) and nothing else:
-- no e-mail, no phone, no other event, no way to change anything. The owner can change the
-- link (the old one stops working at once) or switch it off.

create table if not exists public.invitation_share_links (
  event_id uuid primary key references public.invitation_events(id) on delete cascade,
  -- Random, unguessable token (generated in the dashboard, 24+ URL-safe characters).
  token text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint share_token_format check (token ~ '^[A-Za-z0-9_-]{24,64}$')
);

create or replace function public.set_invitation_share_links_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists invitation_share_links_set_updated_at on public.invitation_share_links;
create trigger invitation_share_links_set_updated_at
before update on public.invitation_share_links
for each row execute function public.set_invitation_share_links_updated_at();

alter table public.invitation_share_links enable row level security;

-- Only the owner of the event can see, create, change or delete its link.
drop policy if exists "Owners can manage share links" on public.invitation_share_links;
create policy "Owners can manage share links" on public.invitation_share_links
  for all to authenticated
  using (
    exists (
      select 1 from public.invitation_events e
      where e.id = event_id and e.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.invitation_events e
      where e.id = event_id and e.owner_id = (select auth.uid())
    )
  );

revoke all on public.invitation_share_links from anon;
grant select, insert, update, delete on public.invitation_share_links to authenticated;

-- Public read path for the couple: everything the follow-up page needs, for one valid token.
-- Returns null when the token is unknown (or was changed / switched off).
create or replace function public.get_couple_rsvps(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'event', jsonb_build_object(
      'title', e.title,
      'hosts', e.hosts,
      'event_date', e.event_date,
      'venue_name', e.venue_name,
      'slug', e.slug,
      'status', e.status
    ),
    'guests', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', g.id,
          'full_name', g.full_name,
          'attendance', g.attendance,
          'party_size', g.party_size,
          'message', g.message,
          'created_at', g.created_at
        )
        order by g.created_at desc
      )
      from public.invitation_guests g
      where g.event_id = e.id
    ), '[]'::jsonb)
  )
  from public.invitation_share_links l
  join public.invitation_events e on e.id = l.event_id
  where p_token ~ '^[A-Za-z0-9_-]{24,64}$'
    and l.token = p_token
$$;

revoke all on function public.get_couple_rsvps(text) from public;
grant execute on function public.get_couple_rsvps(text) to anon, authenticated;
