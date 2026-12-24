-- UPDATE 128: Fan-Chat lädt wieder (Hotfix zu update-127)
-- Die Reaktionen-Tabelle verwies auf profiles – dadurch fand die Datenbank zwei Wege von
-- „Nachricht“ zu „Profil“ und der Chat konnte nicht mehr laden. Jetzt verweist sie auf das Konto selbst.
alter table public.chat_reaktionen drop constraint if exists chat_reaktionen_user_id_fkey;
alter table public.chat_reaktionen add constraint chat_reaktionen_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;
notify pgrst, 'reload schema';
select 'Fan-Chat repariert' as status;
