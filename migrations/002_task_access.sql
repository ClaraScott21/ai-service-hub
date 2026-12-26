create table if not exists task_access (
  task_id text primary key,
  token_hash text not null
);
