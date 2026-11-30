-- Invitia: multi-tenant events and RSVP responses
create extension if not exists pgcrypto;

create table if not exists public.invitation_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  event_type text not null default 'Autre',
  title text not null,
  hosts text,
  event_date timestamptz,
  venue_name text,
  venue_address text,
  maps_url text,
  cover_image_url text,
  gallery jsonb not null default '[]'::jsonb,
  schedule jsonb not null default '[]'::jsonb,
  design jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invitation_guests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.invitation_events(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  attendance text not null check (attendance in ('yes','no','maybe')),
  party_size integer not null default 1 check (party_size between 1 and 20),
  message text,
  created_at timestamptz not null default now()
);

create index if not exists invitation_events_owner_idx on public.invitation_events(owner_id);
create index if not exists invitation_events_slug_idx on public.invitation_events(slug);
create index if not exists invitation_guests_event_idx on public.invitation_guests(event_id);

alter table public.invitation_events enable row level security;
alter table public.invitation_guests enable row level security;

-- Public visitors may read published event pages only.
create policy "Public can read published events" on public.invitation_events
  for select using (status = 'published' or owner_id = auth.uid());
create policy "Owners can create events" on public.invitation_events
  for insert to authenticated with check (owner_id = auth.uid());
create policy "Owners can update events" on public.invitation_events
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owners can delete events" on public.invitation_events
  for delete to authenticated using (owner_id = auth.uid());

-- Owners can see/manage RSVP records; public can submit an RSVP only to a published event.
create policy "Owners can read guest responses" on public.invitation_guests
  for select to authenticated using (
    exists (select 1 from public.invitation_events e where e.id = event_id and e.owner_id = auth.uid())
  );
create policy "Public can submit RSVP to published event" on public.invitation_guests
  for insert with check (
    exists (select 1 from public.invitation_events e where e.id = event_id and e.status = 'published')
  );
create policy "Owners can update guest responses" on public.invitation_guests
  for update to authenticated using (
    exists (select 1 from public.invitation_events e where e.id = event_id and e.owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.invitation_events e where e.id = event_id and e.owner_id = auth.uid())
  );
create policy "Owners can delete guest responses" on public.invitation_guests
  for delete to authenticated using (
    exists (select 1 from public.invitation_events e where e.id = event_id and e.owner_id = auth.uid())
  );

grant select on public.invitation_events to anon, authenticated;
grant insert, update, delete on public.invitation_events to authenticated;
grant insert on public.invitation_guests to anon, authenticated;
grant select, update, delete on public.invitation_guests to authenticated;

-- Before production: add rate limiting / CAPTCHA to public RSVP submissions.
