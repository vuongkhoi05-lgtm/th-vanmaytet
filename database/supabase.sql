
-- ============================================
-- TET 2027 LUCKY - DATABASE
-- ============================================

create extension if not exists pgcrypto;

-- 1. PROFILES
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    email text,
    role text not null default 'user'
        check (role in ('user', 'admin')),
    created_at timestamptz not null default now()
);

-- 2. PRIZES
create table if not exists public.prizes (
    code text primary key,
    name text not null,
    amount integer not null check (amount >= 0),
    active boolean not null default true
);

insert into public.prizes(code, name, amount)
values
    ('p2', 'Lì xì 5.000đ', 5000),
    ('p3', 'Lì xì 10.000đ', 10000),
    ('p4', 'Lì xì 20.000đ', 20000),
    ('p5', 'Lì xì 50.000đ', 50000),
    ('p6', 'Lì xì 100.000đ', 100000),
    ('p7', 'Lì xì 200.000đ', 200000),
    ('p7', 'Lì xì 500.000đ', 500000),
    ('p8', 'Chúc bạn may mắn lần sau', 0)
on conflict (code) do nothing;

-- 3. PERSONAL PRIZE SETTINGS

create table if not exists public.prize_settings (
    id bigint generated always as identity primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    prize_code text not null references public.prizes(code),
    weight numeric(5,2) not null default 0
        check (weight >= 0 and weight <= 100),
    unique(user_id, prize_code)
);

-- 4. GAME HISTORY

create table if not exists public.game_history (
    id bigint generated always as identity primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    game_type text not null check (
        game_type in (
            'wheel', 'box', 'scratch', 'dice',
            'envelope', 'number', 'slot', 'tree'
        )
    ),
    prize_code text not null,
    prize_name text not null,
    amount integer not null default 0,
    created_at timestamptz not null default now()
);

-- 5. CREATE USER PROFILE AND DEFAULT SETTINGS

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles(id, email, role)
    values(new.id, new.email, 'user');

    insert into public.prize_settings(user_id, prize_code, weight)
    values
        (new.id, 'p1', 30),
        (new.id, 'p2', 25),
        (new.id, 'p3', 20),
        (new.id, 'p4', 10),
        (new.id, 'p5', 7),
        (new.id, 'p6', 4),
        (new.id, 'p7', 1),
        (new.id, 'p8', 3);

    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 6. ADMIN CHECK

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
          and role = 'admin'
    );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- 7. ENABLE RLS

alter table public.profiles enable row level security;
alter table public.prizes enable row level security;
alter table public.prize_settings enable row level security;
alter table public.game_history enable row level security;

-- 8. REMOVE OLD POLICIES

drop policy if exists "profile_read" on public.profiles;
drop policy if exists "prize_read" on public.prizes;
drop policy if exists "settings_read" on public.prize_settings;
drop policy if exists "settings_update" on public.prize_settings;
drop policy if exists "history_read" on public.game_history;
drop policy if exists "history_admin_delete" on public.game_history;

-- 9. PROFILE POLICIES

create policy "profile_read"
on public.profiles
for select
to authenticated
using (
    id = (select auth.uid()) or public.is_admin()
);

-- 10. PRIZE POLICIES

create policy "prize_read"
on public.prizes
for select
to authenticated
using (active = true or public.is_admin());

-- 11. PERSONAL SETTINGS

create policy "settings_read"
on public.prize_settings
for select
to authenticated
using (
    user_id = (select auth.uid()) or public.is_admin()
);

create policy "settings_update"
on public.prize_settings
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- 12. HISTORY POLICIES

create policy "history_read"
on public.game_history
for select
to authenticated
using (
    user_id = (select auth.uid()) or public.is_admin()
);

create policy "history_admin_delete"
on public.game_history
for delete
to authenticated
using (public.is_admin());

-- 13. GRANTS

grant select on public.profiles to authenticated;
grant select on public.prizes to authenticated;

grant select on public.prize_settings to authenticated;
grant update(weight) on public.prize_settings to authenticated;

grant select, delete on public.game_history to authenticated;

grant usage, select on sequence public.game_history_id_seq
to authenticated;

-- 14. DRAW GAME - SERVER SIDE RANDOM RESULT

create or replace function public.draw_game(p_game_type text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_total numeric;
    v_random numeric;
    v_sum numeric := 0;
    v_prize record;
begin
    if v_user is null then
        raise exception 'Bạn cần đăng nhập';
    end if;

    if p_game_type not in (
        'wheel', 'box', 'scratch', 'dice',
        'envelope', 'number', 'slot', 'tree'
    ) then
        raise exception 'Trò chơi không hợp lệ';
    end if;

    select sum(s.weight)
    into v_total
    from public.prize_settings s
    join public.prizes p on p.code = s.prize_code
    where s.user_id = v_user
      and p.active = true;

    if v_total is null or abs(v_total - 100) > 0.001 then
        raise exception 'Tổng tỷ lệ phải bằng 100%%';
    end if;

    v_random := random() * v_total;

    for v_prize in
        select
            p.code,
            p.name,
            p.amount,
            s.weight
        from public.prize_settings s
        join public.prizes p on p.code = s.prize_code
        where s.user_id = v_user
          and p.active = true
        order by p.code
    loop
        v_sum := v_sum + v_prize.weight;

        if v_random < v_sum then
            insert into public.game_history(
                user_id,
                game_type,
                prize_code,
                prize_name,
                amount
            )
            values (
                v_user,
                p_game_type,
                v_prize.code,
                v_prize.name,
                v_prize.amount
            );

            return jsonb_build_object(
                'game_type', p_game_type,
                'prize_code', v_prize.code,
                'prize_name', v_prize.name,
                'amount', v_prize.amount
            );
        end if;
    end loop;

    raise exception 'Không tìm thấy phần thưởng';
end;
$$;

revoke all on function public.draw_game(text) from public;
grant execute on function public.draw_game(text) to authenticated;

-- HOÀN TẤT
