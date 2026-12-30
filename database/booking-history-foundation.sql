-- REVIEW-ONLY: shared booking history and private evidence foundation.
-- Not applied to Supabase. Review role assignment and transition enforcement before migration.
create extension if not exists pgcrypto;
create type public.app_role as enum ('organizer','talent','admin');
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, role public.app_role not null, display_name text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now());

-- Assign only public-facing roles at account creation; never accept admin from signup metadata.
create function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'organizer');
  if requested_role not in ('organizer', 'talent') then
    requested_role := 'organizer';
  end if;

  insert into public.profiles (id, role, display_name)
  values (
    new.id,
    requested_role::public.app_role,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 100)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function public.handle_new_user_profile();

create table public.bookings (id uuid primary key default gen_random_uuid(), organizer_id uuid not null references public.profiles(id), talent_id uuid not null references public.profiles(id), event_title text not null, event_date date not null, event_location text, status text not null default 'quotation_requested', currency text not null default 'IDR' check(currency='IDR'), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check(organizer_id<>talent_id));
create table public.booking_events (id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.bookings(id) on delete cascade, actor_id uuid not null references public.profiles(id), event_type text not null, stage text not null, summary text not null, payload jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());
create table public.booking_documents (id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.bookings(id) on delete cascade, uploaded_by uuid not null references public.profiles(id), document_type text not null check(document_type in ('initial_payment_evidence','event_proof','final_payment_evidence','signed_contract','other')), bucket_id text not null default 'booking-private', object_path text not null unique, file_name text not null, mime_type text not null check(mime_type in ('application/pdf','image/jpeg','image/png','image/webp','video/mp4','video/webm')), size_bytes bigint not null check(size_bytes>0 and size_bytes<=52428800), created_at timestamptz not null default now());
-- Immutable historical rows: corrections are represented by new events/documents,
-- never by editing or deleting previously recorded evidence.
create function public.reject_historical_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Historical booking records are immutable';
end;
$$;

create trigger booking_events_no_update
before update or delete on public.booking_events
for each row execute function public.reject_historical_mutation();

create trigger booking_documents_no_update
before update or delete on public.booking_documents
for each row execute function public.reject_historical_mutation();

create index bookings_organizer_idx on public.bookings(organizer_id,created_at desc);
create index bookings_talent_idx on public.bookings(talent_id,created_at desc);
create index booking_events_booking_created_idx on public.booking_events(booking_id,created_at);
create index booking_documents_booking_created_idx on public.booking_documents(booking_id,created_at);
create function public.is_booking_participant(target_booking uuid) returns boolean language sql stable security invoker set search_path='' as $$ select exists(select 1 from public.bookings b where b.id=target_booking and (b.organizer_id=(select auth.uid()) or b.talent_id=(select auth.uid()))) $$;
alter table public.profiles enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_events enable row level security;
alter table public.booking_documents enable row level security;
create policy profiles_read_public_talent on public.profiles for select to anon, authenticated using(role='talent' or id=(select auth.uid()));
create policy bookings_read_participants on public.bookings for select to authenticated using(organizer_id=(select auth.uid()) or talent_id=(select auth.uid()));
create policy bookings_create_organizer on public.bookings for insert to authenticated with check(
  organizer_id=(select auth.uid())
  and exists (
    select 1 from public.profiles organizer_profile
    where organizer_profile.id=(select auth.uid())
      and organizer_profile.role='organizer'
  )
  and exists (
    select 1 from public.profiles talent_profile
    where talent_profile.id=talent_id
      and talent_profile.role='talent'
  )
  and status='quotation_requested'
);
create policy booking_events_read_participants on public.booking_events for select to authenticated using(public.is_booking_participant(booking_id));
create policy booking_documents_read_participants on public.booking_documents for select to authenticated using(public.is_booking_participant(booking_id));
-- No client UPDATE or DELETE policies are granted for booking history or document metadata.
-- Lifecycle mutations and document removal/retention must be handled by audited server-side operations.
-- Document metadata is written only by a trusted server-side upload finalization operation.
-- No direct client INSERT policy is granted on booking_documents.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('booking-private','booking-private',false,52428800,array['application/pdf','image/jpeg','image/png','image/webp','video/mp4','video/webm']) on conflict(id) do nothing;
create policy booking_storage_read_participants on storage.objects for select to authenticated using(
  bucket_id='booking-private'
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
create policy booking_storage_upload_participants on storage.objects for insert to authenticated with check(
  bucket_id='booking-private'
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
  and public.is_booking_participant(((storage.foldername(name))[1])::uuid)
);

  and public.is_booking_participant(((storage.foldername(name))[1])::uuid)
);
create policy booking_storage_upload_participants on storage.objects for insert to authenticated with check(
  bucket_id='booking-private'
  and (storage.foldername(name))[1] is not null
  and (storage.foldername(name))[2]=(select auth.uid())::text
  and public.is_booking_participant(((storage.foldername(name))[1])::uuid)
);

  and (storage.foldername(name))[2]=(select auth.uid())::text
  and public.is_booking_participant(((storage.foldername(name))[1])::uuid)
);

  and public.is_booking_participant(((storage.foldername(name))[1])::uuid)
);
create policy booking_storage_upload_participants on storage.objects for insert to authenticated with check(
  bucket_id='booking-private'
  and (storage.foldername(name))[1] is not null
  and (storage.foldername(name))[2]=(select auth.uid())::text
  and public.is_booking_participant(((storage.foldername(name))[1])::uuid)
);
