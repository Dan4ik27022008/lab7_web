CREATE TABLE IF NOT EXISTS items (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name           VARCHAR(100) NOT NULL CHECK (btrim(name) <> ''),
    description    TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
    photo_filename VARCHAR(64) UNIQUE,
    photo_mime     VARCHAR(20)
                   CHECK (photo_mime IN ('image/jpeg', 'image/png', 'image/gif', 'image/webp')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT photo_fields_together CHECK ((photo_filename IS NULL) = (photo_mime IS NULL))
);
