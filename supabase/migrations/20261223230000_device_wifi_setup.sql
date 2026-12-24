-- Existing service-role-only table. Only the expiry is stored, never Wi-Fi credentials.
alter table public.device_update_state
  add column if not exists wifi_setup_until timestamptz;
