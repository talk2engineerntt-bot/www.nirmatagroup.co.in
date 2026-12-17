create table if not exists user_files (
  id text primary key,
  user_id text not null,
  name text not null,
  kind text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists user_files_user_id_idx on user_files (user_id, created_at desc);
