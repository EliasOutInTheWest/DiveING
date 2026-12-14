-- DiveING: where did my latest posts end up? Run in the Supabase SQL editor (read-only).
-- If "spot" is empty or a different pin than you expect, that is why the photo is not on the spot you are looking at.
select m.created_at, m.type, s.name as spot, m.spot_id, p.username
from public.media m
left join public.spots s on s.id = m.spot_id
left join public.profiles p on p.id = m.user_id
order by m.created_at desc
limit 20;
