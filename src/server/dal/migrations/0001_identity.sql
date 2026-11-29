-- BASTION account system, migration 0001.
-- PostgreSQL 15+. Runs unchanged on managed PostgreSQL (production) and PGlite (local development).
-- A user is a stable UUID; everything that proves identity lives in separate tables, so
-- organisations, memberships and federated identities can be added later as new tables.

CREATE TABLE users (
  id                      uuid PRIMARY KEY,
  display_name            text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 100),
  region                  text NOT NULL DEFAULT 'DE' CHECK (region ~ '^[A-Z]{2}$'),
  language                text NOT NULL DEFAULT 'en' CHECK (language ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  status                  text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending_deletion')),
  created_at              timestamptz NOT NULL,
  updated_at              timestamptz NOT NULL
);

-- Optional short address. Field-level encrypted (AES-256-GCM); row absent when not given.
CREATE TABLE user_addresses (
  user_id                 uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  ciphertext              text NOT NULL,
  key_id                  text NOT NULL,
  updated_at              timestamptz NOT NULL
);

CREATE TABLE emails (
  id                      uuid PRIMARY KEY,
  user_id                 uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind                    text NOT NULL CHECK (kind IN ('primary', 'recovery')),
  address                 text NOT NULL CHECK (char_length(address) <= 254),
  address_normalised      text NOT NULL,
  verified_at             timestamptz,
  created_at              timestamptz NOT NULL
);
CREATE UNIQUE INDEX emails_primary_normalised_uq ON emails (address_normalised) WHERE kind = 'primary';
CREATE UNIQUE INDEX emails_user_kind_uq ON emails (user_id, kind);

CREATE TABLE password_credentials (
  user_id                 uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  phc_hash                text NOT NULL,
  updated_at              timestamptz NOT NULL
);

CREATE TABLE webauthn_credentials (
  id                      uuid PRIMARY KEY,
  user_id                 uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  credential_id           text NOT NULL UNIQUE,
  public_key              bytea NOT NULL,
  sign_count              bigint NOT NULL DEFAULT 0,
  transports              text[] NOT NULL DEFAULT '{}',
  device_type             text NOT NULL CHECK (device_type IN ('singleDevice', 'multiDevice')),
  backed_up               boolean NOT NULL DEFAULT false,
  aaguid                  text,
  name                    text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 64),
  created_at              timestamptz NOT NULL,
  last_used_at            timestamptz
);
CREATE INDEX webauthn_credentials_user_idx ON webauthn_credentials (user_id);

CREATE TABLE totp_credentials (
  user_id                 uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  secret_ciphertext       text NOT NULL,
  key_id                  text NOT NULL,
  confirmed_at            timestamptz,
  last_step               bigint,
  created_at              timestamptz NOT NULL
);

CREATE TABLE recovery_codes (
  id                      uuid PRIMARY KEY,
  user_id                 uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  batch_id                uuid NOT NULL,
  code_hash               text NOT NULL,
  used_at                 timestamptz,
  created_at              timestamptz NOT NULL
);
CREATE INDEX recovery_codes_user_idx ON recovery_codes (user_id, batch_id);

CREATE TABLE sessions (
  id                      uuid PRIMARY KEY,
  token_hash              text NOT NULL UNIQUE,
  csrf_hash               text NOT NULL,
  user_id                 uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state                   text NOT NULL CHECK (state IN ('mfa_pending', 'full')),
  created_at              timestamptz NOT NULL,
  last_activity_at        timestamptz NOT NULL,
  idle_expires_at         timestamptz NOT NULL,
  absolute_expires_at     timestamptz NOT NULL,
  auth_at                 timestamptz NOT NULL,
  step_up_at              timestamptz,
  factors                 text[] NOT NULL DEFAULT '{}',
  ip                      text,
  device_id               text,
  browser                 text,
  os                      text,
  device_kind             text,
  city                    text,
  country                 text,
  revoked_at              timestamptz,
  revoked_reason          text
);
CREATE INDEX sessions_user_idx ON sessions (user_id, revoked_at);

-- Single-use, high-entropy tokens. Only the SHA-256 hash is stored.
CREATE TABLE tokens (
  id                      uuid PRIMARY KEY,
  kind                    text NOT NULL CHECK (kind IN ('verify_email', 'change_primary_email', 'reset_password', 'not_me', 'export_download')),
  token_hash              text NOT NULL UNIQUE,
  user_id                 uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email_id                uuid REFERENCES emails(id) ON DELETE CASCADE,
  subject_id              uuid,
  -- Encrypted (AES-256-GCM) payload, used for the pending address of a primary email change.
  payload                 text,
  expires_at              timestamptz NOT NULL,
  used_at                 timestamptz,
  created_at              timestamptz NOT NULL
);
CREATE INDEX tokens_user_kind_idx ON tokens (user_id, kind);

-- WebAuthn challenges, bound to a session or to a pre-session handle cookie.
CREATE TABLE auth_challenges (
  id                      uuid PRIMARY KEY,
  handle_hash             text NOT NULL UNIQUE,
  purpose                 text NOT NULL CHECK (purpose IN ('passkey_register', 'passkey_signin', 'passkey_stepup')),
  challenge               text NOT NULL,
  user_id                 uuid REFERENCES users(id) ON DELETE CASCADE,
  expires_at              timestamptz NOT NULL,
  created_at              timestamptz NOT NULL
);

CREATE TABLE rate_limits (
  key                     text PRIMARY KEY,
  window_start            timestamptz NOT NULL,
  count                   integer NOT NULL,
  violations              integer NOT NULL DEFAULT 0,
  blocked_until           timestamptz
);

-- Append-only. actor_id is not a foreign key so events survive account erasure in pseudonymised form.
CREATE TABLE audit_events (
  id                      bigserial PRIMARY KEY,
  occurred_at             timestamptz NOT NULL,
  actor_id                text,
  subject_user_id         text,
  action                  text NOT NULL,
  outcome                 text NOT NULL CHECK (outcome IN ('success', 'failure', 'denied')),
  ip                      text,
  session_id              text,
  detail                  jsonb NOT NULL DEFAULT '{}'::jsonb,
  pseudonymised_at        timestamptz
);
CREATE INDEX audit_events_subject_idx ON audit_events (subject_user_id, occurred_at DESC);

-- Updates are allowed only for pseudonymisation (personal columns replaced, nothing else changed)
-- and only when the transaction opts in. Deletes are never allowed.
CREATE FUNCTION audit_events_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'audit_events is append-only';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF coalesce(current_setting('bx.pseudonymise', true), '') <> 'on' THEN
      RAISE EXCEPTION 'audit_events is append-only';
    END IF;
    IF NEW.id <> OLD.id OR NEW.occurred_at <> OLD.occurred_at OR NEW.action <> OLD.action
       OR NEW.outcome <> OLD.outcome OR NEW.pseudonymised_at IS NULL THEN
      RAISE EXCEPTION 'pseudonymisation may only replace personal columns';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER audit_events_append_only
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION audit_events_guard();

CREATE TABLE export_jobs (
  id                      uuid PRIMARY KEY,
  user_id                 uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state                   text NOT NULL CHECK (state IN ('queued', 'ready', 'downloaded', 'expired', 'failed')),
  requested_at            timestamptz NOT NULL,
  ready_at                timestamptz,
  expires_at              timestamptz,
  downloaded_at           timestamptz,
  archive_path            text
);
CREATE INDEX export_jobs_user_idx ON export_jobs (user_id, requested_at DESC);

CREATE TABLE deletion_requests (
  id                      uuid PRIMARY KEY,
  user_id                 uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_at            timestamptz NOT NULL,
  executes_at             timestamptz NOT NULL,
  cancelled_at            timestamptz,
  completed_at            timestamptz
);
CREATE UNIQUE INDEX deletion_requests_open_uq ON deletion_requests (user_id)
  WHERE cancelled_at IS NULL AND completed_at IS NULL;

-- Mail is queued in the request transaction and sent by the job runner,
-- so a mail failure never fails a request. Rows are deleted once sent.
CREATE TABLE mail_outbox (
  id                      uuid PRIMARY KEY,
  template                text NOT NULL,
  recipient               text NOT NULL,
  subject                 text NOT NULL,
  body_text               text NOT NULL,
  state                   text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'sent', 'failed')),
  attempts                integer NOT NULL DEFAULT 0,
  created_at              timestamptz NOT NULL,
  sent_at                 timestamptz
);
CREATE INDEX mail_outbox_state_idx ON mail_outbox (state, created_at);

-- Records that must be kept after erasure, in minimised and pseudonymised form.
CREATE TABLE erasure_records (
  id                      uuid PRIMARY KEY,
  subject_pseudonym       text NOT NULL,
  requested_at            timestamptz NOT NULL,
  completed_at            timestamptz NOT NULL
);
