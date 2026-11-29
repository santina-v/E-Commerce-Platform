const db = require('../db');

exports.listAddresses = (req, res) => {
  const addresses = db
    .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
    .all(req.user.id);
  res.json({ addresses });
};

exports.createAddress = (req, res) => {
  const { full_name, phone, line1, line2, city, state, postal_code, country, is_default } = req.body;

  const createTx = db.transaction(() => {
    const count = db.prepare('SELECT COUNT(*) AS c FROM addresses WHERE user_id = ?').get(req.user.id).c;
    const shouldBeDefault = is_default || count === 0 ? 1 : 0;

    if (shouldBeDefault) {
      db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
    }

    const info = db
      .prepare(`
        INSERT INTO addresses (user_id, full_name, phone, line1, line2, city, state, postal_code, country, is_default)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        req.user.id,
        String(full_name).trim(),
        String(phone).trim(),
        String(line1).trim(),
        line2 ? String(line2).trim() : null,
        String(city).trim(),
        String(state).trim(),
        String(postal_code).trim(),
        country ? String(country).trim() : 'India',
        shouldBeDefault
      );

    return db.prepare('SELECT * FROM addresses WHERE id = ?').get(info.lastInsertRowid);
  });

  const address = createTx();
  res.status(201).json({ address });
};

exports.updateAddress = (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Address not found.' });

  const { full_name, phone, line1, line2, city, state, postal_code, country, is_default } = req.body;

  const updateTx = db.transaction(() => {
    if (is_default) {
      db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
    }

    db.prepare(`
      UPDATE addresses
      SET full_name = ?, phone = ?, line1 = ?, line2 = ?, city = ?, state = ?, postal_code = ?, country = ?, is_default = ?
      WHERE id = ? AND user_id = ?
    `).run(
      full_name ? String(full_name).trim() : existing.full_name,
      phone ? String(phone).trim() : existing.phone,
      line1 ? String(line1).trim() : existing.line1,
      line2 !== undefined ? (line2 ? String(line2).trim() : null) : existing.line2,
      city ? String(city).trim() : existing.city,
      state ? String(state).trim() : existing.state,
      postal_code ? String(postal_code).trim() : existing.postal_code,
      country ? String(country).trim() : existing.country,
      is_default !== undefined ? (is_default ? 1 : 0) : existing.is_default,
      id,
      req.user.id
    );

    return db.prepare('SELECT * FROM addresses WHERE id = ?').get(id);
  });

  res.json({ address: updateTx() });
};

exports.deleteAddress = (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Address not found.' });

  db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(id, req.user.id);

  if (existing.is_default) {
    const next = db.prepare('SELECT id FROM addresses WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(req.user.id);
    if (next) db.prepare('UPDATE addresses SET is_default = 1 WHERE id = ?').run(next.id);
  }

  res.json({ message: 'Address deleted.' });
};
