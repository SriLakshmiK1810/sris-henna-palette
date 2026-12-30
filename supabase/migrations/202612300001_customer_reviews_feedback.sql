-- Sri's Henna Palette customer reviews and feedback. Safe to run once; no existing data is dropped.
create table if not exists public.design_catalog (
  id text primary key,
  title text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.design_reviews (
  id bigint generated always as identity primary key,
  design_id text not null references public.design_catalog(id) on update cascade on delete restrict,
  customer_name text check (customer_name is null or char_length(btrim(customer_name)) <= 100),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(btrim(comment)) between 5 and 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  moderated_at timestamptz
);

create table if not exists public.customer_feedback (
  id bigint generated always as identity primary key,
  customer_name text check (customer_name is null or char_length(btrim(customer_name)) <= 100),
  feedback_type text not null check (feedback_type in ('website', 'service', 'suggestion', 'general')),
  comment text not null check (char_length(btrim(comment)) between 5 and 3000),
  created_at timestamptz not null default now()
);

create index if not exists design_reviews_public_design_idx on public.design_reviews (design_id, created_at desc) where status = 'approved';
create index if not exists design_reviews_status_created_idx on public.design_reviews (status, created_at desc);
create index if not exists customer_feedback_created_idx on public.customer_feedback (created_at desc);
create index if not exists customer_feedback_type_idx on public.customer_feedback (feedback_type, created_at desc);

alter table public.design_catalog enable row level security;
alter table public.design_reviews enable row level security;
alter table public.customer_feedback enable row level security;

drop policy if exists "Public can read design catalog" on public.design_catalog;
create policy "Public can read design catalog" on public.design_catalog for select to anon, authenticated using (true);
drop policy if exists "Public can read approved design reviews" on public.design_reviews;
create policy "Public can read approved design reviews" on public.design_reviews for select to anon, authenticated using (status = 'approved');
drop policy if exists "Public can submit pending design reviews" on public.design_reviews;
create policy "Public can submit pending design reviews" on public.design_reviews for insert to anon, authenticated with check (status = 'pending');
drop policy if exists "Public can submit general feedback" on public.customer_feedback;
create policy "Public can submit general feedback" on public.customer_feedback for insert to anon, authenticated with check (true);

revoke all on public.design_catalog, public.design_reviews, public.customer_feedback from public, anon, authenticated;
grant select on public.design_catalog to anon, authenticated;
grant select (id, design_id, customer_name, rating, comment, status, created_at) on public.design_reviews to anon, authenticated;
grant insert (design_id, customer_name, rating, comment) on public.design_reviews to anon, authenticated;
grant insert (customer_name, feedback_type, comment) on public.customer_feedback to anon, authenticated;
grant usage, select on sequence public.design_reviews_id_seq, public.customer_feedback_id_seq to anon, authenticated;

-- The local authenticated admin server uses the server-only service role. RLS stays enabled.
grant all privileges on public.design_catalog, public.design_reviews, public.customer_feedback to service_role;
grant usage, select on sequence public.design_reviews_id_seq, public.customer_feedback_id_seq to service_role;

insert into public.design_catalog (id, title) values
  ('mini-floral','Mini Floral Design'), ('palm-design-03','Bangle Length Design 01'),
  ('half-hand-florals','Bangle Length Florals'), ('half-hand-design-04','Bangle Length Design 03'),
  ('half-hand-pattern','Bangle Length Pattern'), ('half-hand-design-01','Mid Length Design 01'),
  ('mini-design-03','Minimal Design 03'), ('mini-details','Mini Details'),
  ('mini-design-04-new','Minimal Design 04'), ('mini-design-05','Minimal Design 05'),
  ('palm-length-design-01','Palm Length Design 01'), ('palm-length-design-02','Palm Length Design 02'),
  ('decorative-reference','Decorative Design 01'), ('palm-design-04','Decorative Design 02'),
  ('decorative-reference-03','Decorative Design 03'), ('threefourth-design-reference','3/4th Length Design'),
  ('long-hand-floral','Long-Hand Mehendi Design')
on conflict (id) do update set title = excluded.title, updated_at = now();

-- The server's service role key bypasses RLS and is used only by the authenticated local admin server.
