// routes/availability.js
const express = require('express');
const router = express.Router();
const db = require('../db');

/* =========================================================
   רשימת אילוצים/חסימות (blocks) – בשימוש דף המורה
   GET /api/availability
   ========================================================= */
router.get('/', (req, res) => {
  const sql = `
    SELECT date, start_time, end_time, description, source
    FROM blocks
    ORDER BY date ASC, start_time ASC
  `;
  db.query(sql, (err, rows) => {
    if (err) return res.status(500).send('DB error');
    res.json(rows || []);
  });
});

/* =========================================================
   שעות פנויות לתאריך מסוים (בשימוש דף התלמיד)
   GET /api/availability/by-date/:date?user_id=...
   הגדרה: שעות שלמות 08:00–20:00
   פנוי = אין block בשעה הזו, ואין lesson בסטטוס 'scheduled' בשעה הזו
   שיעורים בסטטוס cancelled_* לא חוסמים.
   ========================================================= */
router.get('/by-date/:date', (req, res) => {
  const { date } = req.params;
  // מחזירים מערך של שעות זמינות כ-rows עם start_time בלבד
  // 08:00 עד 20:00 (כולל 19:00->20:00)
  const hours = [];
  for (let h = 8; h < 21; h++) {
    hours.push(`${String(h).padStart(2,'0')}:00:00`);
  }

  const sql = `
    SELECT 
      -- חסימות
      (SELECT GROUP_CONCAT(TIME_FORMAT(b.start_time,'%H:%i:00'))
       FROM blocks b
       WHERE b.date = ?) AS blocked,
      -- שיעורים תפוסים (scheduled בלבד)
      (SELECT GROUP_CONCAT(TIME_FORMAT(l.start_time,'%H:%i:00'))
       FROM lessons l
       WHERE l.date = ? AND l.status = 'scheduled') AS busy
  `;
  db.query(sql, [date, date], (err, rows) => {
    if (err) return res.status(500).send('DB error');

    const blockedStr = rows?.[0]?.blocked || '';
    const busyStr    = rows?.[0]?.busy || '';

    const blocked = new Set(blockedStr ? blockedStr.split(',') : []);
    const busy    = new Set(busyStr    ? busyStr.split(',')    : []);

    const free = hours
      .filter(hh => !blocked.has(hh) && !busy.has(hh))
      .map(hh => ({ start_time: hh }));

    res.json(free);
  });
});

/* =========================================================
   פתיחת סלוט (אחרי ביטול) – מוחק את ה-block מסוג cancel_hold
   POST /api/availability/open-slot
   body: { date: 'YYYY-MM-DD', start_time: 'HH:MM', end_time?: 'HH:MM' }
   ========================================================= */
router.post('/open-slot', (req, res) => {
  const { date, start_time } = req.body || {};
  if (!date || !start_time) return res.status(400).send('date ו-start_time נדרשים');

  const start = `${start_time}:00`.slice(0,8);

  const sql = `
    DELETE FROM blocks
    WHERE date = ?
      AND start_time = ?
      AND (source = 'cancel_hold' OR description LIKE '%ביטול%')
  `;
  db.query(sql, [date, start], (err, result) => {
    if (err) {
      console.error('open-slot error:', err);
      return res.status(500).send('DB error');
    }
    res.json({ ok: true, removed: result.affectedRows });
  });
});

/* =========================================================
   סגירת סלוט ידנית – מוסיף block
   POST /api/availability/close-slot
   body: { date: 'YYYY-MM-DD', start_time: 'HH:MM', end_time?: 'HH:MM', description?: string }
   ========================================================= */
router.post('/close-slot', (req, res) => {
  const { date, start_time, end_time, description } = req.body || {};
  if (!date || !start_time) return res.status(400).send('date ו-start_time נדרשים');

  const start = `${start_time}:00`.slice(0,8);
  const end   = end_time ? `${end_time}:00`.slice(0,8) : null;

  const sql = `
    INSERT IGNORE INTO blocks (date, start_time, end_time, description, source)
    VALUES (?, ?, COALESCE(?, ADDTIME(?, '01:00:00')), ?, 'manual')
  `;
  db.query(sql, [date, start, end, start, description || 'נעילה ידנית'], (err) => {
    if (err) {
      console.error('close-slot error:', err);
      return res.status(500).send('DB error');
    }
    res.json({ ok: true });
  });
});

module.exports = router;
