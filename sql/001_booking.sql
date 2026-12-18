CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS booking (
  id uuid PRIMARY KEY,
  cabin_id integer NOT NULL,
  arrival date NOT NULL,
  departure date NOT NULL,
  guest_name text,
  guest_email text,
  guest_phone text,
  admin_note text,
  adults integer NOT NULL DEFAULT 1,
  children integer NOT NULL DEFAULT 0,
  status text NOT NULL CHECK (status IN ('held','confirmed','cancelled','expired','conflict','refunded')),
  source text NOT NULL DEFAULT 'website',
  legacy_source text,
  legacy_id text,
  stripe_session_id text UNIQUE,
  stripe_payment_intent_id text UNIQUE,
  amount_czk integer NOT NULL DEFAULT 0,
  price_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  terms_version text,
  hold_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (departure > arrival),
  CHECK (adults >= 1 AND children >= 0),
  UNIQUE (legacy_source, legacy_id)
);

ALTER TABLE booking ADD COLUMN IF NOT EXISTS admin_note text;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_no_overlap') THEN
    ALTER TABLE booking ADD CONSTRAINT booking_no_overlap
      EXCLUDE USING gist (cabin_id WITH =, daterange(arrival, departure, '[)') WITH &&)
      WHERE (status IN ('held', 'confirmed'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS imported_calendar_event (
  id bigserial PRIMARY KEY,
  source_id integer NOT NULL,
  cabin_id integer NOT NULL,
  event_uid text NOT NULL,
  arrival date NOT NULL,
  departure date NOT NULL,
  summary text,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_id, event_uid),
  CHECK (departure > arrival)
);
CREATE INDEX IF NOT EXISTS imported_event_range_idx ON imported_calendar_event USING gist (cabin_id, daterange(arrival, departure, '[)'));

CREATE TABLE IF NOT EXISTS manual_block (
  id bigserial PRIMARY KEY,
  cabin_id integer NOT NULL,
  arrival date NOT NULL,
  departure date NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (departure > arrival)
);
CREATE INDEX IF NOT EXISTS manual_block_range_idx ON manual_block USING gist (cabin_id, daterange(arrival, departure, '[)'));

CREATE TABLE IF NOT EXISTS booking_event (
  stripe_event_id text PRIMARY KEY,
  booking_id uuid,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS booking_notice (
  id bigserial PRIMARY KEY,
  booking_id uuid REFERENCES booking(id),
  kind text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  UNIQUE (booking_id, kind)
);

CREATE TABLE IF NOT EXISTS booking_conflict (
  id bigserial PRIMARY KEY,
  cabin_id integer NOT NULL,
  booking_id uuid,
  source_id integer,
  external_uid text,
  arrival date NOT NULL,
  departure date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  UNIQUE (booking_id, source_id, external_uid)
);

CREATE TABLE IF NOT EXISTS booking_refund (
  id bigserial PRIMARY KEY,
  booking_id uuid NOT NULL REFERENCES booking(id),
  stripe_refund_id text NOT NULL UNIQUE,
  amount_czk integer NOT NULL CHECK (amount_czk > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS system_alert (
  id bigserial PRIMARY KEY,
  source_id integer NOT NULL,
  kind text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  UNIQUE (source_id, kind)
);
