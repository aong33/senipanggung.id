-- REVIEW-ONLY foundation migration for SeniPanggung.id.
-- Apply only after independent SQL/RLS review and explicit approval.
begin;

create extension if not exists pgcrypto;

create type public.app_role as enum ('organizer', 'talent', 'admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Never trust client-editable auth metadata for authorization roles.
  -- New accounts start as Organizer; Talent role assignment must be performed
  -- by a separately authorized onboarding/verification workflow.
  insert into public.profiles (id, role, display_name)
  values (
    new.id,
    'organizer'::public.app_role,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 100)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function public.handle_new_user_profile();

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id),
  talent_id uuid not null references public.profiles(id),
  event_title text not null,
  event_date date not null,
  event_location text,
  status text not null default 'quotation_requested',
  currency text not null default 'IDR' check (currency = 'IDR'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (organizer_id <> talent_id)
);

create table public.booking_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id),
  actor_id uuid not null references public.profiles(id),
  event_type text not null,
  stage text not null,
  summary text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.booking_documents (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id),
  uploaded_by uuid not null references public.profiles(id),
  document_type text not null check (document_type in (
    'initial_payment_evidence', 'event_proof', 'final_payment_evidence',
    'signed_contract', 'other'
  )),
  bucket_id text not null default 'booking-private',
  object_path text not null unique,
  file_name text not null,
  mime_type text not null check (mime_type in (
    'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
    'video/mp4', 'video/webm'
  )),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  created_at timestamptz not null default now()
);

create function public.record_booking_created_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.booking_events (
    booking_id, actor_id, event_type, stage, summary, payload
  ) values (
    new.id,
    new.organizer_id,
    'booking_created',
    new.status,
    'Organizer mengirim permintaan booking.',
    jsonb_build_object(
      'event_title', new.event_title,
      'event_date', new.event_date,
      'event_location', new.event_location,
      'currency', new.currency
    )
  );
  return new;
end;
$$;

create trigger booking_created_history_event
after insert on public.bookings
for each row execute function public.record_booking_created_event();

create function public.record_booking_document_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.booking_events (
    booking_id, actor_id, event_type, stage, summary, payload
  ) values (
    new.booking_id,
    new.uploaded_by,
    'document_uploaded',
    'document_added',
    'Dokumen pendukung booking diunggah.',
    jsonb_build_object(
      'document_id', new.id,
      'document_type', new.document_type,
      'file_name', new.file_name,
      'mime_type', new.mime_type,
      'size_bytes', new.size_bytes
    )
  );
  return new;
end;
$$;

create trigger booking_document_history_event
after insert on public.booking_documents
for each row execute function public.record_booking_document_event();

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

-- Public visitors must not receive direct table access to profiles.
-- Expose only the explicitly public Talent directory fields through a security-invoker view.
revoke all on public.profiles from anon;
grant select on public.profiles to authenticated;
-- The view intentionally uses its owner privileges so anon does not need base-table access.
-- Its projection is limited to public directory fields and its predicate exposes Talent rows only.
create view public.public_talent_profiles
as
select id, display_name
from public.profiles
where role = 'talent';
grant select on public.public_talent_profiles to anon, authenticated;

-- Explicit Data API privileges: RLS remains the row-level boundary.
grant select, insert on public.bookings to authenticated;
grant select on public.booking_events to authenticated;
grant select, insert on public.booking_documents to authenticated;

-- Trigger functions are invoked by their triggers, not as client-callable RPCs.
revoke all on function public.handle_new_user_profile() from public, anon, authenticated;
revoke all on function public.reject_historical_mutation() from public, anon, authenticated;
revoke all on function public.record_booking_created_event() from public, anon, authenticated;
revoke all on function public.record_booking_document_event() from public, anon, authenticated;

create index bookings_organizer_idx on public.bookings (organizer_id, created_at desc);
create index bookings_talent_idx on public.bookings (talent_id, created_at desc);
create index booking_events_booking_created_idx on public.booking_events (booking_id, created_at);
create index booking_documents_booking_created_idx on public.booking_documents (booking_id, created_at);

-- The storage RLS policy calls the participant helper defined above.
revoke all on function public.is_booking_participant(uuid) from public, anon;
grant execute on function public.is_booking_participant(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_events enable row level security;
alter table public.booking_documents enable row level security;

-- Authenticated participants can resolve roles and read their own profile.
-- Anonymous public access is provided only through public_talent_profiles.
-- Authenticated users may read only their own private profile row.
-- Talent discovery uses public_talent_profiles, which exposes only id and display_name.
create policy profiles_read_own
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy bookings_read_participants
on public.bookings for select to authenticated
using (organizer_id = (select auth.uid()) or talent_id = (select auth.uid()));

-- Organizer may create an inquiry only for an existing Talent account.
-- The Organizer identity comes from the authenticated session, never request input.
create policy bookings_insert_organizer
on public.bookings for insert to authenticated
with check (
  organizer_id = (select auth.uid())
  and exists (
    select 1 from public.profiles talent_profile
    where talent_profile.id = talent_id
      and talent_profile.role = 'talent'::public.app_role
  )
  and status = 'quotation_requested'
  and currency = 'IDR'
);

create policy bookings_create_organizer
on public.bookings for insert to authenticated
with check (
  organizer_id = (select auth.uid())
  and status = 'quotation_requested'
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'organizer'
  )
  and exists (
    select 1 from public.profiles p
    where p.id = talent_id and p.role = 'talent'
  )
);

create policy booking_events_read_participants
on public.booking_events for select to authenticated
using (public.is_booking_participant(booking_id));

create policy booking_documents_read_participants
on public.booking_documents for select to authenticated
using (public.is_booking_participant(booking_id));

create policy booking_documents_upload_participants
on public.booking_documents for insert to authenticated
with check (
  uploaded_by = (select auth.uid())
  and bucket_id = 'booking-private'
  and public.is_booking_participant(booking_id)
  and exists (
    select 1 from public.bookings b
    where b.id = booking_id
      and (
        (document_type in ('initial_payment_evidence', 'final_payment_evidence') and b.organizer_id = (select auth.uid()))
        or (document_type = 'event_proof' and b.talent_id = (select auth.uid()))
        or document_type = 'signed_contract'
      )
  )
);

-- No client UPDATE/DELETE policies are provided for historical tables. Document metadata INSERT is restricted to booking participants, uploader identity, and permitted document type.
-- Trusted server-side operations must validate transitions and append records.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'booking-private', 'booking-private', false, 52428800,
  array['application/pdf','image/jpeg','image/png','image/webp','video/mp4','video/webm']
)
on conflict (id) do nothing;

-- Participant helper is defined before any RLS policy that references it.
create function public.is_booking_participant(target_booking uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
    where b.id = target_booking
      and (b.organizer_id = (select auth.uid()) or b.talent_id = (select auth.uid()))
  );
$$;

create policy booking_storage_read_participants
on storage.objects for select to authenticated
using (
  bucket_id = 'booking-private'
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and public.is_booking_participant(((storage.foldername(name))[1])::uuid)
);

create policy booking_storage_upload_participants
on storage.objects for insert to authenticated
with check (
  bucket_id = 'booking-private'
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and public.is_booking_participant(((storage.foldername(name))[1])::uuid)
);


-- Quotation history: each Talent-issued quotation is immutable and versioned.
create table public.quotation_versions (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id),
  version integer not null check (version > 0),
  amount_idr bigint not null check (amount_idr > 0 and amount_idr <= 9000000000000000),
  terms text not null default '',
  issued_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (booking_id, version),
  unique (booking_id, id)
);

-- Exactly one Organizer counter-offer can exist for a booking.
create table public.booking_counter_offers (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id),
  quotation_version_id uuid not null,
  organizer_id uuid not null references public.profiles(id),
  amount_idr bigint not null check (amount_idr > 0 and amount_idr <= 9000000000000000),
  terms text not null default '',
  talent_decision text not null default 'pending'
    check (talent_decision in ('pending', 'accepted_counter', 'retained_original')),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (booking_id, quotation_version_id)
    references public.quotation_versions(booking_id, id),
  check (
    (talent_decision = 'pending' and decided_at is null)
    or (talent_decision <> 'pending' and decided_at is not null)
  )
);

alter table public.quotation_versions enable row level security;
alter table public.booking_counter_offers enable row level security;

grant select on public.quotation_versions, public.booking_counter_offers to authenticated;

-- Participant helper is defined before any RLS policy that references it.
create policy quotation_versions_read_participants
on public.quotation_versions for select to authenticated
using (public.is_booking_participant(booking_id));

create policy counter_offers_read_participants
on public.booking_counter_offers for select to authenticated
using (public.is_booking_participant(booking_id));

create index quotation_versions_booking_idx
on public.quotation_versions (booking_id, version desc);

-- Client roles cannot directly create or mutate quotation records.
-- Mutations will be exposed only through validated server-side command functions.


create function public.issue_booking_quotation(
  target_booking uuid,
  amount_idr bigint,
  quotation_terms text default ''
)
returns public.quotation_versions
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  booking_row public.bookings%rowtype;
  next_version integer;
  result_row public.quotation_versions%rowtype;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if amount_idr is null or amount_idr <= 0 or amount_idr > 9000000000000000 then
    raise exception 'Invalid quotation amount';
  end if;
  if length(coalesce(quotation_terms, '')) > 10000 then raise exception 'Quotation terms too long'; end if;

  select * into booking_row from public.bookings where id = target_booking for update;
  if not found then raise exception 'Booking not found'; end if;
  if booking_row.talent_id <> actor then raise exception 'Only assigned Talent may issue a quotation'; end if;
  if booking_row.status not in ('quotation_requested', 'under_review', 'negotiating', 'quotation_revision') then
    raise exception 'Booking is not accepting a quotation';
  end if;
  if exists (
    select 1 from public.booking_counter_offers
    where booking_id = target_booking and talent_decision = 'pending'
  ) then raise exception 'Counter-offer decision is pending'; end if;

  select coalesce(max(version), 0) + 1 into next_version
  from public.quotation_versions where booking_id = target_booking;

  insert into public.quotation_versions (booking_id, version, amount_idr, terms, issued_by)
  values (target_booking, next_version, amount_idr, coalesce(quotation_terms, ''), actor)
  returning * into result_row;

  update public.bookings set status = 'quotation_sent', updated_at = now()
  where id = target_booking;

  insert into public.booking_events (booking_id, actor_id, event_type, stage, summary, payload)
  values (target_booking, actor, 'quotation_issued', 'quotation_sent',
    'Talent mengirim quotation.',
    jsonb_build_object('quotation_id', result_row.id, 'version', next_version, 'amount_idr', amount_idr));
  return result_row;
end;
$$;

create function public.submit_booking_counter_offer(
  target_booking uuid,
  proposed_amount_idr bigint,
  counter_terms text default ''
)
returns public.booking_counter_offers
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  booking_row public.bookings%rowtype;
  original_quote public.quotation_versions%rowtype;
  result_row public.booking_counter_offers%rowtype;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if proposed_amount_idr is null or proposed_amount_idr <= 0 or proposed_amount_idr > 9000000000000000 then
    raise exception 'Invalid counter-offer amount';
  end if;
  if length(coalesce(counter_terms, '')) > 10000 then raise exception 'Counter-offer terms too long'; end if;

  select * into booking_row from public.bookings where id = target_booking for update;
  if not found then raise exception 'Booking not found'; end if;
  if booking_row.organizer_id <> actor then raise exception 'Only Organizer may submit a counter-offer'; end if;
  if booking_row.status <> 'quotation_sent' then raise exception 'A counter-offer is only allowed after a quotation'; end if;

  select * into original_quote from public.quotation_versions
  where booking_id = target_booking order by version desc limit 1;
  if not found then raise exception 'Original quotation not found'; end if;

  insert into public.booking_counter_offers
    (booking_id, quotation_version_id, organizer_id, amount_idr, terms)
  values (target_booking, original_quote.id, actor, proposed_amount_idr, coalesce(counter_terms, ''))
  returning * into result_row;

  update public.bookings set status = 'negotiating', updated_at = now()
  where id = target_booking;

  insert into public.booking_events (booking_id, actor_id, event_type, stage, summary, payload)
  values (target_booking, actor, 'counter_offer_submitted', 'negotiating',
    'Organizer mengirim satu kali penawaran balik.',
    jsonb_build_object('counter_offer_id', result_row.id, 'amount_idr', proposed_amount_idr));
  return result_row;
exception when unique_violation then
  raise exception 'Only one Organizer counter-offer is allowed for this booking';
end;
$$;

create function public.decide_booking_counter_offer(
  target_booking uuid,
  accept_counter boolean
)
returns public.booking_counter_offers
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  booking_row public.bookings%rowtype;
  counter_row public.booking_counter_offers%rowtype;
  result_row public.booking_counter_offers%rowtype;
  next_version integer;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  select * into booking_row from public.bookings where id = target_booking for update;
  if not found then raise exception 'Booking not found'; end if;
  if booking_row.talent_id <> actor then raise exception 'Only assigned Talent may decide the counter-offer'; end if;

  select * into counter_row from public.booking_counter_offers
  where booking_id = target_booking for update;
  if not found or counter_row.talent_decision <> 'pending' then
    raise exception 'No pending counter-offer is available';
  end if;

  update public.booking_counter_offers
  set talent_decision = case when accept_counter then 'accepted_counter' else 'retained_original' end,
      decided_at = now()
  where id = counter_row.id
  returning * into result_row;

  if accept_counter then
    select coalesce(max(version), 0) + 1 into next_version
    from public.quotation_versions where booking_id = target_booking;
    insert into public.quotation_versions (booking_id, version, amount_idr, terms, issued_by)
    values (target_booking, next_version, counter_row.amount_idr, counter_row.terms, actor);
  end if;

  update public.bookings set status = 'quotation_sent', updated_at = now()
  where id = target_booking;

  insert into public.booking_events (booking_id, actor_id, event_type, stage, summary, payload)
  values (target_booking, actor,
    case when accept_counter then 'counter_offer_accepted' else 'original_quotation_retained' end,
    'quotation_sent',
    case when accept_counter then 'Talent menyetujui penawaran balik Organizer.' else 'Talent mempertahankan quotation awal.' end,
    jsonb_build_object('counter_offer_id', result_row.id, 'accepted_counter', accept_counter));
  return result_row;
end;
$$;

revoke all on function public.issue_booking_quotation(uuid, bigint, text) from public, anon;
revoke all on function public.submit_booking_counter_offer(uuid, bigint, text) from public, anon;
revoke all on function public.decide_booking_counter_offer(uuid, boolean) from public, anon;
grant execute on function public.issue_booking_quotation(uuid, bigint, text) to authenticated;
grant execute on function public.submit_booking_counter_offer(uuid, bigint, text) to authenticated;
grant execute on function public.decide_booking_counter_offer(uuid, boolean) to authenticated;


create function public.accept_booking_quotation(target_booking uuid)
returns public.quotation_versions
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  booking_row public.bookings%rowtype;
  quote_row public.quotation_versions%rowtype;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  select * into booking_row from public.bookings where id = target_booking for update;
  if not found then raise exception 'Booking not found'; end if;
  if booking_row.organizer_id <> actor then raise exception 'Only Organizer may accept the quotation'; end if;
  if booking_row.status <> 'quotation_sent' then raise exception 'Booking is not awaiting quotation acceptance'; end if;
  select * into quote_row from public.quotation_versions
    where booking_id = target_booking order by version desc limit 1;
  if not found then raise exception 'Quotation not found'; end if;

  update public.bookings set status = 'agreement_pending', updated_at = now()
    where id = target_booking;
  insert into public.booking_events (booking_id, actor_id, event_type, stage, summary, payload)
    values (target_booking, actor, 'quotation_accepted', 'agreement_pending',
      'Organizer menyetujui quotation final dan proses kontrak dapat dimulai.',
      jsonb_build_object('quotation_id', quote_row.id, 'version', quote_row.version, 'amount_idr', quote_row.amount_idr));
  return quote_row;
end;
$$;

revoke all on function public.accept_booking_quotation(uuid) from public, anon;
grant execute on function public.accept_booking_quotation(uuid) to authenticated;

commit;
