CREATE TRIGGER revisions_append BEFORE INSERT ON revisions
WHEN NEW.revision != (SELECT revision FROM quotes WHERE id = NEW.quote_id)
  OR NEW.revision != 1 + COALESCE((
       SELECT max(revision) FROM revisions WHERE quote_id = NEW.quote_id
     ), 0)
BEGIN
    SELECT RAISE(ABORT, 'Expected next revision');
END;

CREATE TRIGGER revisions_no_update BEFORE UPDATE ON revisions
BEGIN
    SELECT RAISE(ABORT, 'Immutable revision');
END;

CREATE TRIGGER revisions_no_delete BEFORE DELETE ON revisions
BEGIN
    SELECT RAISE(ABORT, 'Immutable revision');
END;

CREATE TRIGGER quotes_advance BEFORE UPDATE ON quotes
WHEN NEW.owner_id != OLD.owner_id OR NEW.id != OLD.id OR NEW.revision != OLD.revision + 1
BEGIN
    SELECT RAISE(ABORT, 'Expected head advance');
END;
