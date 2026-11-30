create table if not exists public.menfess (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) between 3 and 280),
  sender text not null default 'anonim' check (char_length(sender) <= 24),
  tag text not null default 'menfess',
  status text not null default 'pending' check (status in ('pending', 'approved')),
  created_at timestamptz not null default now()
);

create index if not exists menfess_status_created_idx
  on public.menfess (status, created_at desc);

alter table public.menfess enable row level security;

-- Publik hanya bisa membaca yang sudah disetujui.
create policy "public read approved"
  on public.menfess for select
  using (status = 'approved');

-- Publik hanya bisa mengirim sebagai pending (tidak bisa langsung approved).
create policy "public insert pending"
  on public.menfess for insert
  with check (status = 'pending' and char_length(text) between 3 and 280 and char_length(sender) <= 24);

grant select, insert on public.menfess to anon;
