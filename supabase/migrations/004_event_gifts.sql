-- Invitia: « Cadeaux des mariés » — Mobile Money gift details per event.
--
-- No money transits through Invitia: guests transfer from their own Mobile Money app.
-- This table only stores the couple's receiving details (number + "Nom à trouver") per
-- operator. It is private to the event owner; guests read the strict minimum through
-- public.get_event_gift_options(), which never returns a disabled operator.

create table if not exists public.invitation_gift_settings (
  event_id uuid primary key references public.invitation_events(id) on delete cascade,
  enabled boolean not null default false,

  mtn_enabled boolean not null default false,
  mtn_number text,
  mtn_name text,

  moov_enabled boolean not null default false,
  moov_number text,
  moov_name text,

  celtiis_enabled boolean not null default false,
  celtiis_number text,
  celtiis_name text,

  -- Optional WhatsApp number of the couple, used to pre-address the confirmation message.
  whatsapp_number text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Numbers are stored normalised: digits only, optional leading "+", 8 to 15 digits.
  constraint gift_mtn_number_format check (mtn_number is null or mtn_number ~ '^\+?[0-9]{8,15}$'),
  constraint gift_moov_number_format check (moov_number is null or moov_number ~ '^\+?[0-9]{8,15}$'),
  constraint gift_celtiis_number_format check (celtiis_number is null or celtiis_number ~ '^\+?[0-9]{8,15}$'),
  constraint gift_whatsapp_number_format check (whatsapp_number is null or whatsapp_number ~ '^[0-9]{8,15}$'),

  constraint gift_mtn_name_length check (mtn_name is null or char_length(btrim(mtn_name)) between 2 and 80),
  constraint gift_moov_name_length check (moov_name is null or char_length(btrim(moov_name)) between 2 and 80),
  constraint gift_celtiis_name_length check (celtiis_name is null or char_length(btrim(celtiis_name)) between 2 and 80),

  -- An enabled operator must have both its number and its "Nom à trouver".
  constraint gift_mtn_complete check (not mtn_enabled or (mtn_number is not null and mtn_name is not null)),
  constraint gift_moov_complete check (not moov_enabled or (moov_number is not null and moov_name is not null)),
  constraint gift_celtiis_complete check (not celtiis_enabled or (celtiis_number is not null and celtiis_name is not null)),

  -- Gifts can only be switched on with at least one operator (one, two or all three).
  constraint gift_at_least_one_operator check (not enabled or mtn_enabled or moov_enabled or celtiis_enabled)
);

-- Self-contained updated_at trigger (does not depend on any other migration).
create or replace function public.set_invitation_gift_settings_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists invitation_gift_settings_set_updated_at on public.invitation_gift_settings;
create trigger invitation_gift_settings_set_updated_at
before update on public.invitation_gift_settings
for each row execute function public.set_invitation_gift_settings_updated_at();

alter table public.invitation_gift_settings enable row level security;

-- Only the owner of the event can read or change its gift details.
drop policy if exists "Owners can manage gift settings" on public.invitation_gift_settings;
create policy "Owners can manage gift settings" on public.invitation_gift_settings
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

-- No direct table access for anonymous visitors.
revoke all on public.invitation_gift_settings from anon;
grant select, insert, update, delete on public.invitation_gift_settings to authenticated;

-- Public read path for guests: only enabled operators of a published event with gifts on.
create or replace function public.get_event_gift_options(p_event_id uuid)
returns table (operator text, phone text, account_name text, whatsapp_number text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.operator, o.phone, o.account_name, s.whatsapp_number
  from public.invitation_gift_settings s
  join public.invitation_events e on e.id = s.event_id
  cross join lateral (
    values
      (1, 'mtn', s.mtn_enabled, s.mtn_number, s.mtn_name),
      (2, 'moov', s.moov_enabled, s.moov_number, s.moov_name),
      (3, 'celtiis', s.celtiis_enabled, s.celtiis_number, s.celtiis_name)
  ) as o(position, operator, is_enabled, phone, account_name)
  where s.event_id = p_event_id
    and e.status = 'published'
    and s.enabled
    and o.is_enabled
  order by o.position
$$;

revoke all on function public.get_event_gift_options(uuid) from public;
grant execute on function public.get_event_gift_options(uuid) to anon, authenticated;
