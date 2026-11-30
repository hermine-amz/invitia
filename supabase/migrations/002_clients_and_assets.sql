-- Invitia: private client records and uploaded invitation assets
create table if not exists public.invitation_clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  email text,
  private_notes text not null default '',
  budget numeric(12,2),
  amount_paid numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.invitation_events
  add column if not exists client_id uuid references public.invitation_clients(id) on delete set null;

create index if not exists invitation_clients_owner_idx on public.invitation_clients(owner_id);
create index if not exists invitation_events_client_idx on public.invitation_events(client_id);

alter table public.invitation_clients enable row level security;

drop policy if exists "Owners can manage their clients" on public.invitation_clients;
create policy "Owners can manage their clients" on public.invitation_clients
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

grant select, insert, update, delete on public.invitation_clients to authenticated;

-- Uploaded photos are public-readable because published invitations display them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invitation-assets', 'invitation-assets', true, 10485760, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif'];

drop policy if exists "Public can view invitation assets" on storage.objects;
create policy "Public can view invitation assets" on storage.objects
  for select using (bucket_id = 'invitation-assets');

drop policy if exists "Owners can upload invitation assets" on storage.objects;
create policy "Owners can upload invitation assets" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'invitation-assets' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Owners can update invitation assets" on storage.objects;
create policy "Owners can update invitation assets" on storage.objects
  for update to authenticated
  using (bucket_id = 'invitation-assets' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'invitation-assets' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Owners can delete invitation assets" on storage.objects;
create policy "Owners can delete invitation assets" on storage.objects
  for delete to authenticated
  using (bucket_id = 'invitation-assets' and (storage.foldername(name))[1] = auth.uid()::text);
