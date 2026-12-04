-- Run AFTER schema.sql. Only admins (rows in `admins`) get any access.
-- Clients never touch the database directly; server routes use the service role key.

create or replace function public.is_admin()
returns boolean
language sql
security definer          -- lets it read `admins` without hitting RLS recursion
stable
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

alter table events         enable row level security;
alter table photos         enable row level security;
alter table gallery_links  enable row level security;
alter table admins         enable row level security;
alter table gallery_access enable row level security;
alter table selections     enable row level security;
alter table audit_log      enable row level security;

create policy "admin only" on events         for all using (is_admin()) with check (is_admin());
create policy "admin only" on photos         for all using (is_admin()) with check (is_admin());
create policy "admin only" on gallery_links  for all using (is_admin()) with check (is_admin());
create policy "admin only" on admins         for all using (is_admin()) with check (is_admin());
create policy "admin only" on gallery_access for all using (is_admin()) with check (is_admin());
create policy "admin only" on selections     for all using (is_admin()) with check (is_admin());
create policy "admin only" on audit_log      for all using (is_admin()) with check (is_admin());

-- No policies for anon / normal logged-in users = no access at all.
