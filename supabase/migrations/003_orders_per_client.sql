-- Invitia: orders belong to clients, not to the client profile.
create table if not exists public.invitation_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references public.invitation_clients(id) on delete cascade,
  title text not null,
  description text not null default '',
  private_notes text not null default '',
  budget numeric(12,2),
  amount_paid numeric(12,2) not null default 0,
  due_date date,
  status text not null default 'pending'
    check (status in ('pending','in_progress','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Preserve any existing client-level financial information as a first order before removing it.
insert into public.invitation_orders (owner_id, client_id, title, private_notes, budget, amount_paid)
select owner_id, id, 'Commande initiale', private_notes, budget, amount_paid
from public.invitation_clients
where private_notes <> '' or budget is not null or amount_paid <> 0
on conflict do nothing;

alter table public.invitation_clients
  drop column if exists private_notes,
  drop column if exists budget,
  drop column if exists amount_paid;

alter table public.invitation_events
  add column if not exists order_id uuid references public.invitation_orders(id) on delete set null;

create index if not exists invitation_orders_owner_idx on public.invitation_orders(owner_id);
create index if not exists invitation_orders_client_idx on public.invitation_orders(client_id);
create index if not exists invitation_events_order_idx on public.invitation_events(order_id);

alter table public.invitation_orders enable row level security;
drop policy if exists "Owners can manage their orders" on public.invitation_orders;
create policy "Owners can manage their orders" on public.invitation_orders
  for all to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.invitation_clients c
      where c.id = client_id and c.owner_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.invitation_orders to authenticated;
