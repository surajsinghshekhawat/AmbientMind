-- Provenance for the authority gate: whether this sender is in a position to
-- ask, and the clues shown on unverified suggestions. Existing rows are
-- trusted (user-created, or mail extracted before the gate existed).
ALTER TABLE tasks ADD COLUMN authority TEXT NOT NULL DEFAULT 'trusted';
ALTER TABLE tasks ADD COLUMN authority_reasons TEXT NOT NULL DEFAULT '[]';
