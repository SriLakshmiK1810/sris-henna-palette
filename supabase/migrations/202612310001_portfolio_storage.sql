-- Additive portfolio persistence for Vercel. Existing tables and rows are untouched.
create table if not exists public.portfolio_state (
  id text primary key check (id = 'current'),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.portfolio_state enable row level security;
revoke all on public.portfolio_state from public, anon, authenticated;
grant all privileges on public.portfolio_state to service_role;

-- The migration script creates the public-read/private-write Storage bucket only if absent.
-- Do not add an anonymous upload policy: signed upload URLs are minted server-side.
