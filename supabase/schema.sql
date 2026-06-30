-- Run this SQL in the Supabase SQL editor

create table rooms (
  id uuid default gen_random_uuid() primary key,
  room_code text unique not null,
  title text,
  subject text,
  grade text,
  data jsonb,
  created_at timestamp default now()
);

create table sessions (
  id uuid default gen_random_uuid() primary key,
  room_id uuid references rooms(id),
  student_name text,
  current_puzzle int default 0,
  score int default 0,
  hints_used int default 0,
  completed boolean default false,
  time_seconds int default 0,
  items_collected int default 0,
  lock_attempts int default 0,
  started_at timestamp default now(),
  updated_at timestamp default now()
);

-- Enable realtime on sessions table
alter publication supabase_realtime add table sessions;

-- Migration for existing databases:
-- alter table sessions add column if not exists items_collected int default 0;
-- alter table sessions add column if not exists lock_attempts int default 0;
