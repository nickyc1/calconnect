-- Defaults preserve private Busy syncing. No existing calendar events are rewritten.
alter table public.user_accounts
  add column sync_rules jsonb not null default '{"excluded_title_terms":[],"destination_modes":{}}'::jsonb
  check (jsonb_typeof(sync_rules) = 'object');
