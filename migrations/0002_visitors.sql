create table if not exists site_stats (
  id int primary key,
  visitors int not null
);

insert into site_stats (id, visitors)
values (1, 5000)
on conflict (id) do nothing;
