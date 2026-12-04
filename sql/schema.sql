-- Run this whole file in Supabase Dashboard > SQL Editor.
create table events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  client_name text,
  selection_limit int,
  deadline timestamptz,
  download_permission text not null default 'off' check (download_permission in ('off','compressed','original')),
  watermark boolean not null default false,
  status text not null default 'draft' check (status in ('draft','open','submitted','closed')),
  created_at timestamptz default now()
);

create table photos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  original_key text,
  storage_key text,
  thumb_key text,
  status text not null default 'processing' check (status in ('processing','ready','failed')),
  original_name text,
  sort_order int default 0,
  created_at timestamptz default now()
);

create table gallery_links (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  code_hash text not null,
  code_hint text,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  expires_at timestamptz,
  revoked boolean default false,
  created_at timestamptz default now()
);

create table admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table gallery_access (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz default now(),
  unique (event_id, user_id)
);

create table selections (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  photo_id uuid not null references photos(id) on delete cascade,
  status text not null check (status in ('selected','rejected','maybe')),
  note text,
  updated_by uuid references auth.users(id),
  updated_at timestamptz default now(),
  unique (event_id, photo_id)
);

create table audit_log (
  id bigint generated always as identity primary key,
  actor text,
  action text not null,
  event_id uuid,
  meta jsonb,
  created_at timestamptz default now()
);
