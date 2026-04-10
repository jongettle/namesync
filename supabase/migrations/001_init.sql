-- NameSync — Initial Schema
-- Run this in the Supabase SQL Editor for your project.
-- All tables are scoped to workspaces from day one.

-- ── workspaces ────────────────────────────────────────────────
create table if not exists workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  plan        text not null default 'free',
  created_at  timestamptz not null default now()
);

-- ── workspace_members ─────────────────────────────────────────
-- user_id is a Clerk user ID (text, not uuid)
-- First member of a new workspace is always 'admin'
create table if not exists workspace_members (
  user_id       text not null,
  workspace_id  uuid not null references workspaces(id) on delete cascade,
  role          text not null check (role in ('admin', 'member')),
  joined_at     timestamptz not null default now(),
  primary key (user_id, workspace_id)
);

-- ── workspace_tokens ──────────────────────────────────────────
-- Any member can create; only admins can edit or deactivate.
create table if not exists workspace_tokens (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references workspaces(id) on delete cascade,
  key               text not null,
  suggested_values  text[] not null default '{}',
  description       text,
  is_active         boolean not null default true,
  created_by        text not null,
  created_at        timestamptz not null default now(),
  last_edited_by    text,
  last_edited_at    timestamptz,
  unique (workspace_id, key)
);

-- ── naming_rules ──────────────────────────────────────────────
-- slots is an ordered jsonb array — array index = position in assembled name
create table if not exists naming_rules (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references workspaces(id) on delete cascade,
  platform      text,
  asset_type    text not null,
  slots         jsonb not null default '[]',
  separator     text not null default '_',
  date_format   text not null default 'yyyyMMdd',
  examples      text[] not null default '{}',
  notes         text,
  created_by    text not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ── name_records ──────────────────────────────────────────────
-- Written every time a user completes a name through the extension.
-- token_values feeds back into workspace_tokens.suggested_values.
create table if not exists name_records (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references workspaces(id) on delete cascade,
  rule_id         uuid references naming_rules(id) on delete set null,
  user_id         text not null,
  generated_name  text not null,
  accepted        boolean not null default true,
  modified_name   text,
  token_values    jsonb not null default '{}',
  skipped_slots   text[] not null default '{}',
  source          text not null check (source in ('extension', 'dashboard')),
  created_at      timestamptz not null default now()
);

-- ── Indexes ───────────────────────────────────────────────────
create index if not exists workspace_members_user_id_idx on workspace_members(user_id);
create index if not exists workspace_tokens_workspace_id_idx on workspace_tokens(workspace_id);
create index if not exists naming_rules_workspace_id_idx on naming_rules(workspace_id);
create index if not exists name_records_workspace_id_idx on name_records(workspace_id);
create index if not exists name_records_user_id_idx on name_records(user_id);
