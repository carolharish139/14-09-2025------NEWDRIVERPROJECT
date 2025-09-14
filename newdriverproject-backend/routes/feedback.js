// routes/feedback.js
const express = require('express');
const router = express.Router();

const mysql = require('mysql2/promise');
require('dotenv').config();

const dbPromise = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});

/** ===== אתחול/מיגרציה קלה לטבלת feedback =====
 * מוודא שהעמודות is_read ו-created_at קיימות. אם לא — מוסיף.
 * הוסרו לוגים "schema OK" כדי לא להציף את הקונסול.
 */
async function initFeedbackTable() {
  try {
    const [cols] = await dbPromise.query(`SHOW COLUMNS FROM feedback`);
    const names = new Set(cols.map(c => c.Field));

    const alters = [];
    if (!names.has('is_read')) {
      alters.push(`ADD COLUMN is_read TINYINT(1) NOT NULL DEFAULT 0 AFTER message`);
    }
    if (!names.has('created_at')) {
      alters.push(`ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`);
    }

    if (alters.length) {
      await dbPromise.query(`ALTER TABLE feedback ${alters.join(', ')}`);
      console.log('✅ feedback: columns added:', alters.join(', '));
    }
    // אם הכל קיים — לא מדפיסים כלום
  } catch (e) {
    console.error('⚠️ initFeedbackTable error:', e);
  }
}

// מריצים את האתחול מיד בטעינת הראוטר
initFeedbackTable();

/** ===== שליחת משוב ע"י תלמיד =====
 * body: { user_id, message }
 */
router.post('/', async (req, res) => {
  const { user_id, message } = req.body;
  if (!user_id || !message) return res.status(400).send('חסרים פרטים');

  try {
    await initFeedbackTable();
    await dbPromise.query(
      `INSERT INTO feedback (user_id, message, is_read) VALUES (?, ?, 0)`,
      [user_id, String(message).trim()]
    );
    res.status(201).send('המשוב נשלח');
  } catch (err) {
    console.error('❌ שגיאה בהכנסת משוב:', err);
    res.status(500).send('שגיאה בשמירת משוב');
  }
});

/** ===== שליפת כל המשובים (לתצוגת מורה) ===== */
router.get('/', async (_req, res) => {
  try {
    const [rows] = await dbPromise.query(
      `SELECT f.id, f.user_id, f.message, f.is_read, f.created_at, u.name
       FROM feedback f
       JOIN users u ON f.user_id = u.user_id
       ORDER BY f.created_at DESC`
    );
    res.json(rows || []);
  } catch (err) {
    console.error('❌ שגיאה בשליפת משובים:', err);
    res.status(500).send('שגיאה בשליפת משובים');
  }
});

/** ===== ספירת הודעות שלא נקראו (Badge) ===== */
router.get('/unread-count', async (_req, res) => {
  try {
    await initFeedbackTable();
    const [rows] = await dbPromise.query(
      `SELECT COUNT(*) AS unread FROM feedback WHERE is_read = 0`
    );
    res.json({ unread: Number(rows?.[0]?.unread || 0) });
  } catch (err) {
    console.error('❌ שגיאה בספירת הודעות לא נקראו:', err);
    // לא מפילים את ה-UI — מחזירים 0
    res.json({ unread: 0 });
  }
});

/** ===== סימון כל ההודעות כנקראו (כניסה לדף המורה) ===== */
router.post('/mark-read', async (_req, res) => {
  try {
    await initFeedbackTable();
    await dbPromise.query(`UPDATE feedback SET is_read = 1 WHERE is_read = 0`);
    res.json({ ok: true });
  } catch (err) {
    console.error('❌ שגיאה בסימון הודעות כנקראו:', err);
    res.status(500).send('שגיאה בסימון הודעות');
  }
});

/** ===== סימון הודעה יחידה כנקראה (אופציונלי) ===== */
router.patch('/:id/read', async (req, res) => {
  const { id } = req.params;
  try {
    await initFeedbackTable();
    const [r] = await dbPromise.query(
      `UPDATE feedback SET is_read = 1 WHERE id = ?`,
      [id]
    );
    if (r.affectedRows === 0) return res.status(404).send('הודעה לא נמצאה');
    res.json({ ok: true });
  } catch (err) {
    console.error('❌ שגיאה בסימון הודעה כנקראה:', err);
    res.status(500).send('שגיאה בסימון הודעה');
  }
});

/** ===== מחיקת הודעה ===== */
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await dbPromise.query(`DELETE FROM feedback WHERE id = ?`, [id]);
    res.status(200).send('המשוב נמחק');
  } catch (err) {
    console.error('❌ שגיאה במחיקת משוב:', err);
    res.status(500).send('שגיאה במחיקה');
  }
});

module.exports = router;
