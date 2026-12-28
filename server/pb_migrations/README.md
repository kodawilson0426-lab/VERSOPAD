# pb_migrations

Intentionally empty. PocketBase's JS migration API changes between
releases, so this package does not ship a migration written against a
guessed version. Instead:

1. Deploy a pinned PocketBase release (see `../README.md`).
2. Create the schema once via the admin UI import of
   `../pb_schema.json`, verified field-by-field and rule-by-rule
   against `../schema.md` (the authoritative spec).
3. Let PocketBase snapshot that schema as a migration from your
   pinned version (admin UI / automigrate), and keep that generated
   file with your deployment — it is guaranteed to match the binary
   you actually run.
