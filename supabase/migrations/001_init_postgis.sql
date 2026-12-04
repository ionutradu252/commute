-- Commute v2: Production PostgreSQL + PostGIS Schema
-- Run this migration in your Supabase SQL Editor (https://supabase.com/dashboard)

create extension if not exists postgis;
create extension if not exists pgcrypto;

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  avatar_url text,
  bio text default '',
  car_model text default '',
  license_plate text default '',
  rating numeric(3, 2) default 5.00,
  reviews_count integer default 0,
  points integer default 200,
  co2_saved_kg numeric(10, 2) default 0,
  shared_km numeric(10, 2) default 0,
  completed_rides_count integer default 0,
  kyc_verified boolean default false,
  created_at timestamptz default now()
);

-- 2. RIDES (with PostGIS LineString + GIST index)
create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete cascade,
  origin_label text not null,
  origin_lat double precision not null,
  origin_lng double precision not null,
  destination_label text not null,
  destination_lat double precision not null,
  destination_lng double precision not null,
  route_coords jsonb not null,
  route_line geography(LineString, 4326),
  departure_time time not null,
  arrival_time time not null,
  days_of_week integer[] not null default '{0,1,2,3,4}',
  total_seats integer not null check (total_seats between 1 and 6),
  available_seats integer not null check (available_seats >= 0),
  status text not null default 'active' check (status in ('active', 'cancelled', 'completed')),
  created_at timestamptz default now()
);

create index if not exists idx_rides_route_line_gist on public.rides using gist (route_line);
create index if not exists idx_rides_status on public.rides (status);

-- 3. BOOKINGS (supports multi-leg relay via itinerary_group_id + leg_order)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  itinerary_group_id uuid not null default gen_random_uuid(),
  leg_order integer not null default 1,
  total_legs integer not null default 1,
  ride_id uuid not null references public.rides(id) on delete cascade,
  driver_id uuid not null references public.profiles(id) on delete cascade,
  passenger_id uuid not null references public.profiles(id) on delete cascade,
  pickup_label text not null,
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  dropoff_label text not null,
  dropoff_lat double precision not null,
  dropoff_lng double precision not null,
  scheduled_departure text not null,
  estimated_minutes integer not null,
  shared_km numeric(8, 2) not null,
  points_reward integer not null,
  co2_saved_kg numeric(8, 2) not null,
  route_slice_coords jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'completed', 'cancelled')),
  reviewed_by_passenger boolean not null default false,
  created_at timestamptz default now()
);

create index if not exists idx_bookings_passenger on public.bookings (passenger_id);
create index if not exists idx_bookings_driver on public.bookings (driver_id);

-- 4. DIRECT CHAT MESSAGES
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz default now()
);

create index if not exists idx_messages_booking on public.messages (booking_id, created_at);

-- 5. REVIEWS
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  driver_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  rating numeric(2, 1) not null check (rating >= 1 and rating <= 5),
  comment text default '',
  created_at timestamptz default now()
);

-- 6. REWARDS & VOUCHERS
create table if not exists public.rewards_catalog (
  id text primary key,
  partner_name text not null,
  title text not null,
  description text not null,
  category text not null,
  points_cost integer not null check (points_cost > 0),
  accent_color text not null
);

create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  reward_id text not null references public.rewards_catalog(id),
  title text not null,
  partner_name text not null,
  points_spent integer not null,
  code text not null unique,
  used boolean not null default false,
  redeemed_at timestamptz default now()
);

-- =========================================================================
-- POSTGIS CORRIDOR MATCHING RPC
-- Enforces directional order along driver route: pickup_frac < dropoff_frac
-- =========================================================================
create or replace function public.match_direct_rides(
  p_origin_lat double precision,
  p_origin_lng double precision,
  p_dest_lat double precision,
  p_dest_lng double precision,
  p_max_walk_m double precision default 650
)
returns table (
  ride_id uuid,
  pickup_dist_m double precision,
  dropoff_dist_m double precision,
  pickup_frac double precision,
  dropoff_frac double precision
)
language sql
stable
security definer
as $$
  with pts as (
    select
      st_setsrid(st_makepoint(p_origin_lng, p_origin_lat), 4326) as orig_geom,
      st_setsrid(st_makepoint(p_dest_lng, p_dest_lat), 4326) as dest_geom
  )
  select
    r.id as ride_id,
    st_distance(r.route_line, pts.orig_geom::geography) as pickup_dist_m,
    st_distance(r.route_line, pts.dest_geom::geography) as dropoff_dist_m,
    st_linelocatepoint(r.route_line::geometry, pts.orig_geom) as pickup_frac,
    st_linelocatepoint(r.route_line::geometry, pts.dest_geom) as dropoff_frac
  from public.rides r, pts
  where r.status = 'active'
    and r.available_seats >= 1
    and r.route_line is not null
    and st_dwithin(r.route_line, pts.orig_geom::geography, p_max_walk_m)
    and st_dwithin(r.route_line, pts.dest_geom::geography, p_max_walk_m)
    and st_linelocatepoint(r.route_line::geometry, pts.orig_geom) + 0.08
      < st_linelocatepoint(r.route_line::geometry, pts.dest_geom);
$$;

-- =========================================================================
-- ATOMIC WORKFLOW RPCs (prevent double-booking & client-side point spoofing)
-- =========================================================================
create or replace function public.accept_booking_atomic(p_booking_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  v_booking public.bookings%rowtype;
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if v_booking.driver_id <> auth.uid() then raise exception 'Forbidden'; end if;
  if v_booking.status <> 'pending' then raise exception 'Booking already processed'; end if;

  update public.rides
    set available_seats = available_seats - 1
    where id = v_booking.ride_id and available_seats >= 1;
  if not found then raise exception 'No seats available'; end if;

  update public.bookings set status = 'accepted' where id = p_booking_id;
end;
$$;

create or replace function public.complete_booking_atomic(p_booking_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  v_booking public.bookings%rowtype;
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if auth.uid() not in (v_booking.driver_id, v_booking.passenger_id) then raise exception 'Forbidden'; end if;
  if v_booking.status <> 'accepted' then raise exception 'Booking must be accepted first'; end if;

  update public.bookings set status = 'completed' where id = p_booking_id;

  update public.profiles
    set points = points + v_booking.points_reward,
        co2_saved_kg = co2_saved_kg + v_booking.co2_saved_kg,
        shared_km = shared_km + v_booking.shared_km,
        completed_rides_count = completed_rides_count + 1
    where id = v_booking.driver_id;

  update public.profiles
    set co2_saved_kg = co2_saved_kg + v_booking.co2_saved_kg,
        shared_km = shared_km + v_booking.shared_km,
        completed_rides_count = completed_rides_count + 1
    where id = v_booking.passenger_id;
end;
$$;

create or replace function public.redeem_reward_atomic(p_reward_id text)
returns public.vouchers
language plpgsql
security definer
as $$
declare
  v_reward public.rewards_catalog%rowtype;
  v_voucher public.vouchers%rowtype;
  v_code text;
begin
  select * into v_reward from public.rewards_catalog where id = p_reward_id;
  if not found then raise exception 'Reward not found'; end if;

  update public.profiles
    set points = points - v_reward.points_cost
    where id = auth.uid() and points >= v_reward.points_cost;
  if not found then raise exception 'Insufficient points'; end if;

  v_code := 'CMT-' || upper(substring(encode(gen_random_bytes(4), 'hex') from 1 for 8));

  insert into public.vouchers (user_id, reward_id, title, partner_name, points_spent, code)
  values (auth.uid(), v_reward.id, v_reward.title, v_reward.partner_name, v_reward.points_cost, v_code)
  returning * into v_voucher;

  return v_voucher;
end;
$$;

-- =========================================================================
-- ROW LEVEL SECURITY (RLS)
-- =========================================================================
alter table public.profiles enable row level security;
alter table public.rides enable row level security;
alter table public.bookings enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.rewards_catalog enable row level security;
alter table public.vouchers enable row level security;

create policy "Profiles readable by authenticated" on public.profiles for select using (true);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users insert own profile" on public.profiles for insert with check (auth.uid() = id);

create policy "Active rides readable by all" on public.rides for select using (true);
create policy "Drivers manage own rides" on public.rides for all using (auth.uid() = driver_id);

create policy "Booking participants read" on public.bookings for select using (auth.uid() in (driver_id, passenger_id));
create policy "Passengers create bookings" on public.bookings for insert with check (auth.uid() = passenger_id);
create policy "Participants update bookings" on public.bookings for update using (auth.uid() in (driver_id, passenger_id));

create policy "Booking participants chat" on public.messages for select using (
  exists (select 1 from public.bookings b where b.id = booking_id and auth.uid() in (b.driver_id, b.passenger_id))
);
create policy "Booking participants send chat" on public.messages for insert with check (
  auth.uid() = sender_id and
  exists (select 1 from public.bookings b where b.id = booking_id and auth.uid() in (b.driver_id, b.passenger_id))
);

create policy "Reviews readable by all" on public.reviews for select using (true);
create policy "Passengers insert own review" on public.reviews for insert with check (auth.uid() = author_id);

create policy "Rewards catalog readable" on public.rewards_catalog for select using (true);
create policy "Users read own vouchers" on public.vouchers for select using (auth.uid() = user_id);
