-- Google and Apple sign-in. The provider subject is the stable id.
-- Password hashes stay in password_credentials and are not copied here.

CREATE TABLE federated_identities (
  id                      uuid PRIMARY KEY,
  user_id                 uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider                text NOT NULL CHECK (provider IN ('google', 'apple')),
  subject                 text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 255),
  email                   text NOT NULL CHECK (char_length(email) <= 254),
  created_at              timestamptz NOT NULL,
  last_used_at            timestamptz NOT NULL
);
CREATE UNIQUE INDEX federated_provider_subject_uq ON federated_identities (provider, subject);
CREATE INDEX federated_user_idx ON federated_identities (user_id);

-- The original check constraint name is auth_challenges_purpose_check.
-- Look it up so a renamed constraint still gets replaced.
DO $$
DECLARE
  cname text;
BEGIN
  SELECT con.conname INTO cname
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  WHERE rel.relname = 'auth_challenges'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) ILIKE '%purpose%';
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE auth_challenges DROP CONSTRAINT %I', cname);
  END IF;
END $$;

ALTER TABLE auth_challenges ADD CONSTRAINT auth_challenges_purpose_check
  CHECK (purpose IN ('passkey_register', 'passkey_signin', 'passkey_stepup', 'oauth_google', 'oauth_apple'));
