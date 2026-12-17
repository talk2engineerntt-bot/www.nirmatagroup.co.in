alter table user_files add column if not exists bytes integer not null default 0;

update user_files
set bytes = greatest((length(content) * 3) / 4, 0)
where bytes = 0 and content <> '';
