-- Fix missing Data API grants on public.profiles
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;
