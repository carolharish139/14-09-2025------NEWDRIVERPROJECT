// routes/users.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcrypt');

/* =========================================================
   התחברות משתמש
   body: { idNumber, password }
   ========================================================= */
router.post('/login', (req, res) => {
  const { idNumber, password } = req.body;

  const query = 'SELECT * FROM users WHERE user_id = ?';
  db.query(query, [idNumber], async (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).send('שגיאה בשרת');
    }

    if (results.length === 0) {
      return res.status(401).send('תעודת זהות לא קיימת');
    }

    const user = results[0];

    // 🔒 לא פעיל? חסום התחברות
    if (user.active === 0) {
      return res.status(403).send('החשבון הזה לא פעיל – פנה למורה להפעלה מחדש');
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).send('סיסמה שגויה');
    }

    res.json({
      message: 'התחברת בהצלחה!',
      user: {
        idNumber: user.user_id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        birthDate: user.birth_date,
        address: user.address,
        role: user.role,
        active: !!user.active,
      }
    });
  });
});

/* =========================================================
   קבלת כל המשתמשים
   ========================================================= */
router.get('/', (req, res) => {
  const query = 'SELECT * FROM users';
  db.query(query, (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Error fetching users');
    }
    res.json(results);
  });
});

/* =========================================================
   חיפוש תלמידים לפי שם/אימייל (למורה)
   GET /api/users/search?name=<query>&include_inactive=1
   ברירת מחדל: מחזיר רק פעילים
   ========================================================= */
router.get('/search', (req, res) => {
  const q = String(req.query.name || '').trim();
  const like = `%${q}%`;
  const includeInactive = String(req.query.include_inactive || '0') === '1';

  const sql = `
    SELECT user_id, name, email, phone, address, role, active
    FROM users
    WHERE role = 'student'
      ${includeInactive ? '' : 'AND active = 1'}
      AND (? = '' OR name LIKE ? OR email LIKE ?)
    ORDER BY name ASC
    LIMIT 50
  `;
  db.query(sql, [q, like, like], (err, rows) => {
    if (err) {
      console.error('users/search error:', err);
      return res.status(500).send('DB error');
    }
    res.json(rows || []);
  });
});

/* =========================================================
   הרשמת משתמש חדש (student)
   body: { idNumber, name, email, phone, password, birth_date, address }
   ========================================================= */
router.post('/register', async (req, res) => {
  const { idNumber, name, email, phone, password, birth_date, address } = req.body;

  const checkQuery = 'SELECT * FROM users WHERE email = ?';
  db.query(checkQuery, [email], async (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Error checking email');
    }

    if (results.length > 0) {
      return res.status(400).send('כתובת המייל כבר קיימת במערכת');
    }

    try {
      const hashedPassword = await bcrypt.hash(password, 10);

      const insertQuery = `
        INSERT INTO users (user_id, name, email, phone, password, birth_date, address, role, active)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'student', 1)
      `;

      db.query(
        insertQuery,
        [idNumber, name, email, phone, hashedPassword, birth_date, address],
        (err2) => {
          if (err2) {
            console.error(err2);
            return res.status(500).send('Error registering user');
          }
          res.status(201).send('המשתמש נוצר בהצלחה');
        }
      );
    } catch (errHash) {
      console.error(errHash);
      res.status(500).send('Error hashing password');
    }
  });
});

/* =========================================================
   שליפת משתמש לפי ID
   ========================================================= */
router.get('/:id', (req, res) => {
  const userId = req.params.id;

  const query = 'SELECT * FROM users WHERE user_id = ?';
  db.query(query, [userId], (err, results) => {
    if (err) {
      console.error('Error fetching user:', err);
      return res.status(500).json({ message: 'Error fetching user' });
    }

    if (results.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = results[0];
    res.json({
      user_id: user.user_id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      birth_date: user.birth_date,
      address: user.address,
      role: user.role,
      active: !!user.active,
    });
  });
});

/* =========================================================
   עדכון פרטי משתמש לפי ID (פרופיל)
   ========================================================= */
router.put('/:id', (req, res) => {
  const userId = req.params.id;
  const { name, email, phone, birth_date, address } = req.body;

  const query = `
    UPDATE users 
    SET name = ?, email = ?, phone = ?, birth_date = ?, address = ?
    WHERE user_id = ?
  `;

  db.query(query, [name, email, phone, birth_date, address, userId], (err) => {
    if (err) {
      console.error('Error updating user:', err);
      return res.status(500).json({ message: 'Error updating user' });
    }

    res.json({ message: 'המשתמש עודכן בהצלחה' });
  });
});

/* =========================================================
   שינוי סטטוס פעילות (הפעל/השבת)
   PUT /api/users/:userId/active   body: { active: true|false }
   ========================================================= */
router.put('/:userId/active', (req, res) => {
  const userId = parseInt(req.params.userId, 10);
  const active = !!req.body?.active;
  if (!Number.isFinite(userId)) return res.status(400).send('userId לא חוקי');

  db.query(
    `UPDATE users SET active=? WHERE user_id=? AND role='student'`,
    [active ? 1 : 0, userId],
    (err, result) => {
      if (err) return res.status(500).send('DB error');
      if (result.affectedRows === 0) return res.status(404).send('תלמיד לא נמצא');
      res.json({ ok: true, user_id: userId, active });
    }
  );
});

/* =========================================================
   "מחיקה" – מעכשיו משביתים (active=0) במקום למחוק לצמיתות
   DELETE /api/users/:userId
   ========================================================= */
router.delete('/:userId', (req, res) => {
  const userId = parseInt(req.params.userId, 10);
  if (!Number.isFinite(userId)) return res.status(400).send('userId לא חוקי');

  db.query(
    `UPDATE users SET active=0 WHERE user_id=? AND role='student'`,
    [userId],
    (err, result) => {
      if (err) return res.status(500).send('DB error');
      if (result.affectedRows === 0) return res.status(404).send('תלמיד לא נמצא');
      res.json({ ok: true, user_id: userId, active: false });
    }
  );
});

module.exports = router;
