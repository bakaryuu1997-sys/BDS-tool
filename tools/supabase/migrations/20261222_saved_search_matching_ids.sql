-- Trả đúng danh sách property_id khớp 100% với saved_search_stats
-- (đảm bảo bấm vào chip hiện đủ 100% số căn khớp, không bị thiếu khi vùng rộng như Setagaya)
create or replace function public.saved_search_matching_ids(
  p_search_id uuid,
  p_limit int default 500
)
returns table (
  property_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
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
  v_lays text[];
  v_ad_min numeric;
  v_lat double precision;
  v_lon double precision;
  v_km double precision;
  v_dlat double precision;
  v_dlon double precision;
  v_excl uuid[];
  v_stations text[];
  v_feats text[];
begin
  select ss.id, ss.user_id, ss.crit into s
  from public.saved_searches ss
  where ss.id = p_search_id
    and (v_uid is null or ss.user_id = v_uid);

  if not found then
    return;
  end if;
  v_uid := s.user_id;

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

  select coalesce(array_agg(lower(x)), '{}'::text[]) into v_lays
  from jsonb_array_elements_text(coalesce(v_m->'layouts', '[]'::jsonb)) as x;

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

  return query
  select p.id
  from public.properties p
  where p.user_id = v_uid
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
      (coalesce(array_length(v_lays, 1), 0) > 0 and exists (
        select 1 from unnest(v_lays) ly
        where (ly = '1r' and upper(coalesce(p.layout, '')) ~ '^(1R|ワンルーム)$')
           or (ly = '1k' and upper(coalesce(p.layout, '')) ~ '^1K$')
           or (ly = '1dk' and upper(coalesce(p.layout, '')) ~ '^1S?DK$')
           or (ly = '1ldk' and upper(coalesce(p.layout, '')) ~ '^1S?LDK(\+S)?$')
           or (ly = '2k' and upper(coalesce(p.layout, '')) ~ '^2S?K$')
           or (ly = '2dk' and upper(coalesce(p.layout, '')) ~ '^2S?DK(\+S)?$')
           or (ly = '2ldk' and upper(coalesce(p.layout, '')) ~ '^2S?LDK(\+S)?$')
           or (ly = '3dk' and upper(coalesce(p.layout, '')) ~ '^3S?DK(\+S)?$')
           or (ly = '3ldk' and upper(coalesce(p.layout, '')) ~ '^3S?LDK(\+S)?$')
           or lower(replace(coalesce(p.layout, ''), ' ', '')) = ly
      ))
      or (coalesce(array_length(v_lays, 1), 0) = 0 and (
        v_lay = ''
        or (v_lay = '1r' and upper(coalesce(p.layout, '')) ~ '^(1R|ワンルーム)$')
        or (v_lay = '1k_only' and upper(coalesce(p.layout, '')) ~ '^1K$')
        or (v_lay = '1k' and upper(coalesce(p.layout, '')) ~ '^(1[RK]|ワンルーム)$')
        or (v_lay = '1dk_only' and upper(coalesce(p.layout, '')) ~ '^1S?DK$')
        or (v_lay = '1ldk' and upper(coalesce(p.layout, '')) ~ '^1S?LDK(\+S)?$')
        or (v_lay = '1ldk_2ldk' and upper(coalesce(p.layout, '')) ~ '^(1|2)S?LDK(\+S)?$')
        or (v_lay in ('1dk', '1dk_1ldk') and upper(coalesce(p.layout, '')) ~ '^1(S?L?DK|LDK|SK)(\+S)?$')
        or (v_lay = '2k' and upper(coalesce(p.layout, '')) ~ '^2S?K$')
        or (v_lay = '2dk' and upper(coalesce(p.layout, '')) ~ '^2S?DK(\+S)?$')
        or (v_lay = '2ldk' and upper(coalesce(p.layout, '')) ~ '^2S?LDK(\+S)?$')
        or (v_lay = '3dk' and upper(coalesce(p.layout, '')) ~ '^3S?DK(\+S)?$')
        or (v_lay = '3ldk' and upper(coalesce(p.layout, '')) ~ '^3S?LDK(\+S)?$')
        or (v_lay = '2' and coalesce(nullif(substring(coalesce(p.layout, '') from '^[0-9]+'), '')::int, 1) >= 2)
      ))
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
    )
  order by p.created_at desc
  limit greatest(1, least(500, coalesce(p_limit, 500)));
end;
$$;

revoke all on function public.saved_search_matching_ids(uuid, int) from public, anon;
grant execute on function public.saved_search_matching_ids(uuid, int) to authenticated;
