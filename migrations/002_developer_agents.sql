create table if not exists developer_agents (
  id text primary key,
  record jsonb not null,
  updated_at timestamptz not null default now()
);
