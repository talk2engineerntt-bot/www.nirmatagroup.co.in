create table if not exists shop_otp (
  phone text primary key,
  code_hash text not null,
  expires_at timestamptz not null
);

create table if not exists shop_sessions (
  token text primary key,
  phone text not null,
  created_at timestamptz not null default now()
);

create table if not exists shop_data (
  phone text primary key,
  cart text not null default '{}',
  searches text not null default '[]'
);
