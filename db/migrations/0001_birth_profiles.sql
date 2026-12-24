-- Apply once through a migration run after the isolated Neon database is provisioned.
CREATE TABLE birth_profiles (
  owner_id text NOT NULL,
  id uuid NOT NULL,
  label text NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 60),
  birth jsonb NOT NULL CHECK (jsonb_typeof(birth) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, id)
);
CREATE INDEX birth_profiles_owner_updated_idx ON birth_profiles (owner_id, updated_at DESC, id);
