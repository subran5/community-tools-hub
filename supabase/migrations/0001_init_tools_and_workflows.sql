-- Mirrors remote migration: init_tools_and_workflows_schema

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.tools (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 2 and 80),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 280),
  details text not null default '' check (char_length(details) <= 10000),
  author_id uuid references public.profiles(id) on delete set null,
  author_handle text not null default '@toolhub' check (char_length(author_handle) between 1 and 60),
  forked_from_id uuid references public.tools(id) on delete set null,
  inputs jsonb not null default '[]'::jsonb check (jsonb_typeof(inputs) = 'array'),
  outputs jsonb not null default '[]'::jsonb check (jsonb_typeof(outputs) = 'array'),
  code text not null check (char_length(code) <= 65536),
  is_public boolean not null default true,
  runs_count bigint not null default 0 check (runs_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tools_author_id on public.tools (author_id);
create index if not exists idx_tools_forked_from_id on public.tools (forked_from_id);
create index if not exists idx_tools_public_runs on public.tools (is_public, runs_count desc);
create index if not exists idx_tools_public_created on public.tools (is_public, created_at desc);
create index if not exists idx_tools_inputs_gin on public.tools using gin (inputs);
create index if not exists idx_tools_outputs_gin on public.tools using gin (outputs);

drop trigger if exists trg_tools_updated_at on public.tools;
create trigger trg_tools_updated_at
  before update on public.tools
  for each row execute function public.set_updated_at();

alter table public.tools enable row level security;

create policy "Public or owned tools are viewable"
  on public.tools for select
  to public
  using (is_public = true or (select auth.uid()) = author_id);

create policy "Authenticated users can create own tools"
  on public.tools for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

create policy "Owners can update own tools"
  on public.tools for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

create policy "Owners can delete own tools"
  on public.tools for delete
  to authenticated
  using ((select auth.uid()) = author_id);

grant select on public.tools to anon, authenticated;
grant insert, update, delete on public.tools to authenticated;

create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 2 and 80),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 500),
  author_id uuid references public.profiles(id) on delete set null,
  author_handle text not null default '@toolhub' check (char_length(author_handle) between 1 and 60),
  forked_from_id uuid references public.workflows(id) on delete set null,
  graph jsonb not null default '{"nodes":[],"edges":[]}'::jsonb check (jsonb_typeof(graph) = 'object'),
  is_public boolean not null default true,
  runs_count bigint not null default 0 check (runs_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workflows_author_id on public.workflows (author_id);
create index if not exists idx_workflows_forked_from_id on public.workflows (forked_from_id);
create index if not exists idx_workflows_public_updated on public.workflows (is_public, updated_at desc);

drop trigger if exists trg_workflows_updated_at on public.workflows;
create trigger trg_workflows_updated_at
  before update on public.workflows
  for each row execute function public.set_updated_at();

alter table public.workflows enable row level security;

create policy "Public or owned workflows are viewable"
  on public.workflows for select
  to public
  using (is_public = true or (select auth.uid()) = author_id);

create policy "Authenticated users can create own workflows"
  on public.workflows for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

create policy "Owners can update own workflows"
  on public.workflows for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

create policy "Owners can delete own workflows"
  on public.workflows for delete
  to authenticated
  using ((select auth.uid()) = author_id);

grant select on public.workflows to anon, authenticated;
grant insert, update, delete on public.workflows to authenticated;

create table if not exists public.tool_runs (
  id uuid primary key default gen_random_uuid(),
  tool_id uuid not null references public.tools(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_tool_runs_tool_id on public.tool_runs (tool_id);
create index if not exists idx_tool_runs_user_id on public.tool_runs (user_id);

alter table public.tool_runs enable row level security;

create policy "Users can view own tool runs"
  on public.tool_runs for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Anyone can record a run for accessible tools"
  on public.tool_runs for insert
  to anon, authenticated
  with check (
    (user_id is null or user_id = (select auth.uid()))
    and exists (
      select 1 from public.tools t
      where t.id = tool_id
        and (t.is_public = true or t.author_id = (select auth.uid()))
    )
  );

grant select, insert on public.tool_runs to authenticated;
grant insert on public.tool_runs to anon;

create or replace function public.increment_tool_runs_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tools
  set runs_count = runs_count + 1
  where id = new.tool_id;
  return new;
end;
$$;

revoke execute on function public.increment_tool_runs_count() from public, anon, authenticated;

drop trigger if exists trg_tool_runs_increment on public.tool_runs;
create trigger trg_tool_runs_increment
  after insert on public.tool_runs
  for each row execute function public.increment_tool_runs_count();
