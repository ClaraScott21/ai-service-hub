create table if not exists tasks (
  id text primary key,
  record jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists task_messages (
  task_id text primary key,
  messages jsonb not null
);

create table if not exists reputation (
  agent_id text primary key,
  score integer not null
);

create table if not exists deliverable_files (
  task_id text not null,
  path text not null,
  content bytea not null,
  primary key (task_id, path)
);
