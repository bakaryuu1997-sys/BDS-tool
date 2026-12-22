-- Đếm chính xác số căn hợp & số căn mới (+N) trên toàn bộ kho properties cho từng chip Tìm kiếm đã lưu.
create or replace function public.saved_search_stats(p_user uuid default auth.uid())
returns table (
  id uuid,
  total_count int,
  new_count int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  v_crit jsonb;
  v_f jsonb;
  v_m jsonb;
  v_near jsonb;
  v_b jsonb;
  v_budget numeric;
  v_size numeric;
  v_walk int;
  v_kind text;
  v_lay text;
  v_ad_min numeric;
  v_lat double precision;
  v_lon double precision;
  v_km double precision;
  v_dlat double precision;
  v_dlon double precision;
  v_excl uuid[];
  v_stations text[];
  v_feats text[];
  v_total int;
  v_new int;
begin
  for s in
    select ss.id, ss.crit, ss.last_seen_at
    from public.saved_searches ss
    where ss.user_id = p_user
  loop
    v_crit := coalesce(s.crit, '{}'::jsonb);
    v_f := coalesce(v_crit->'f', '{}'::jsonb);
    v_m := coalesce(v_crit->'mcp', '{}'::jsonb);
    v_near := v_crit->'near';
    v_b := v_crit->'b';

    v_budget := nullif(coalesce(v_m->>'budget_man', v_f->>'price', ''), '')::numeric;
    v_size := nullif(coalesce(v_m->>'size_min', v_f->>'size', ''), '')::numeric;
    v_walk := nullif(coalesce(v_m->>'walk_max', v_f->>'walk', ''), '')::int;
    v_kind := coalesce(nullif(v_m->>'kind', ''), nullif(v_f->>'kind', ''), '');
    v_lay := lower(coalesce(nullif(v_m->>'layout', ''), nullif(v_f->>'lay', ''), ''));

    select coalesce(array_agg(x), '{}'::text[]) into v_feats
    from jsonb_array_elements_text(coalesce(v_f->'feats', '[]'::jsonb)) as x;

    select coalesce(array_agg(x::uuid), '{}'::uuid[]) into v_excl
    from jsonb_array_elements_text(coalesce(v_crit->'excluded_ids', '[]'::jsonb)) as x
    where x ~ '^[0-9a-fA-F-]{36}$';

    select coalesce(array_agg(x), '{}'::text[]) into v_stations
    from jsonb_array_elements_text(coalesce(v_m->'stations', '[]'::jsonb)) as x;

    v_ad_min := nullif(v_m->>'ad_min', '')::numeric;
    if v_ad_min is null then
      if 'ad3' = any(v_feats) then v_ad_min := 3;
      elsif 'ad2' = any(v_feats) then v_ad_min := 2;
      elsif 'ad1' = any(v_feats) then v_ad_min := 1;
      end if;
    end if;

    v_lat := null; v_lon := null; v_km := null;
    if v_near is not null and jsonb_typeof(v_near) = 'object' and (v_near->>'lat') is not null then
      v_lat := (v_near->>'lat')::double precision;
      v_lon := (v_near->>'lon')::double precision;
      v_km := coalesce(nullif(v_near->>'km', '')::double precision, 3);
      if coalesce(nullif(v_near->>'maxMin', '')::double precision, 0) > 0 then
        v_km := greatest(v_km, least(20, (v_near->>'maxMin')::double precision * 0.45));
      end if;
      v_dlat := v_km / 111.0;
      v_dlon := v_km / (111.0 * greatest(0.2, cos(radians(v_lat))));
    end if;

    select
      count(*)::int,
      count(*) filter (where s.last_seen_at is not null and p.created_at > s.last_seen_at)::int
    into v_total, v_new
    from public.properties p
    where p.user_id = p_user
      and p.available = true
      and coalesce(p.kind, 'rent') <> 'buy'
      and not (p.id = any(v_excl))
      and (v_budget is null or (coalesce(p.rent, 0) + coalesce(p.kanri, 0)) <= v_budget * 10000)
      and (v_size is null or coalesce(p.size_m2, 0) >= v_size)
      and (v_walk is null or (p.walk_min is not null and p.walk_min <= v_walk))
      and (
        v_kind = ''
        or (v_kind = 'leo' and (p.kind = 'leo' or (p.kind = 'rent' and coalesce(p.furnished, false))))
        or (v_kind = 'rent' and not (p.kind = 'leo' or (p.kind = 'rent' and coalesce(p.furnished, false))))
      )
      and (
        (v_ad_min is not null and coalesce(p.ad_months, 0) >= v_ad_min)
        or (v_ad_min is null and ((p.kind = 'leo' or coalesce(p.furnished, false)) or coalesce(p.ad_months, 0) >= 0.5))
      )
      and (not ('zero' = any(v_feats)) or coalesce(p.zero_initial, false) or coalesce(p.landlord_zero_plan, false))
      and (not ('foreign' = any(v_feats)) or p.foreigner_ok = true)
      and (not ('flat1' = any(v_feats)) or nullif(coalesce(p.multi_floor, ''), '') is null)
      and (not ('pet' = any(v_feats)) or p.pet_ok = true)
      and (
        v_lay = ''
        or (v_lay = '1r' and upper(coalesce(p.layout, '')) ~ '^(1R|ワンルーム)$')
        or (v_lay = '1k_only' and upper(coalesce(p.layout, '')) ~ '^1K$')
        or (v_lay = '1k' and upper(coalesce(p.layout, '')) ~ '^(1[RK]|ワンルーム)$')
        or (v_lay = '1dk_only' and upper(coalesce(p.layout, '')) ~ '^1S?DK$')
        or (v_lay = '1ldk' and upper(coalesce(p.layout, '')) ~ '^1S?LDK(\+S)?$')
        or (v_lay in ('1dk', '1dk_1ldk') and upper(coalesce(p.layout, '')) ~ '^1(S?L?DK|LDK|SK)(\+S)?$')
        or (v_lay = '2k' and upper(coalesce(p.layout, '')) ~ '^2S?K$')
        or (v_lay = '2dk' and upper(coalesce(p.layout, '')) ~ '^2S?DK(\+S)?$')
        or (v_lay = '2ldk' and upper(coalesce(p.layout, '')) ~ '^2S?LDK(\+S)?$')
        or (v_lay = '3dk' and upper(coalesce(p.layout, '')) ~ '^3S?DK(\+S)?$')
        or (v_lay = '3ldk' and upper(coalesce(p.layout, '')) ~ '^3S?LDK(\+S)?$')
        or (v_lay = '2' and coalesce(nullif(substring(coalesce(p.layout, '') from '^[0-9]+'), '')::int, 1) >= 2)
      )
      and (
        (coalesce(array_length(v_stations, 1), 0) > 0 and exists (
          select 1 from unnest(v_stations) st
          where replace(coalesce(p.station, ''), '駅', '') like '%' || replace(st, '駅', '') || '%'
        ))
        or (
          v_lat is not null
          and p.lat is not null and p.lon is not null
          and p.lat between (v_lat - v_dlat) and (v_lat + v_dlat)
          and p.lon between (v_lon - v_dlon) and (v_lon + v_dlon)
          and (6371.0 * 2.0 * asin(sqrt(
            power(sin(radians((p.lat - v_lat) / 2.0)), 2) +
            cos(radians(v_lat)) * cos(radians(p.lat)) *
            power(sin(radians((p.lon - v_lon) / 2.0)), 2)
          ))) <= v_km
        )
        or (
          v_lat is null and v_b is not null and jsonb_typeof(v_b) = 'array' and jsonb_array_length(v_b) = 4
          and p.lat is not null and p.lon is not null
          and p.lat between (v_b->>0)::double precision and (v_b->>2)::double precision
          and p.lon between (v_b->>1)::double precision and (v_b->>3)::double precision
        )
        or (v_lat is null and v_b is null and coalesce(array_length(v_stations, 1), 0) = 0)
      );

    id := s.id;
    total_count := coalesce(v_total, 0);
    new_count := coalesce(v_new, 0);
    return next;
  end loop;
end;
$$;

grant execute on function public.saved_search_stats(uuid) to authenticated;
