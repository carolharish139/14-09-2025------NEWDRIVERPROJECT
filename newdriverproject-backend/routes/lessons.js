// routes/lessons.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const { sendMail } = require('../utils/mailer');

/* ---------- עוזרים ---------- */
const fmtTime = (t) => (t || '').slice(0, 5);
const lessonTimeHeb = (l) => `${l.date} בשעות ${fmtTime(l.start_time)}–${fmtTime(l.end_time)}`;

function teacherEmail(cb) {
  if (process.env.TEACHER_EMAIL) return cb(null, process.env.TEACHER_EMAIL);
  db.query(
    `SELECT email
     FROM users
     WHERE role IN ('admin','teacher') AND email IS NOT NULL
     ORDER BY role='admin' DESC
     LIMIT 1`,
    (e, rows) => (e ? cb(e) : cb(null, rows && rows[0] ? rows[0].email : null))
  );
}

function fetchLessonWithStudent(id, cb) {
  db.query(
    `SELECT l.*,
            u.name    AS student_name,
            u.email   AS student_email,
            u.address AS student_address
     FROM lessons l
     JOIN users u ON u.user_id = l.user_id
     WHERE l.id = ? LIMIT 1`,
    [id],
    (err, rows) => cb(err, rows && rows[0])
  );
}

function updateStatus(id, status, cb) {
  db.query(`UPDATE lessons SET status=? WHERE id=?`, [status, id], cb);
}

/* =========================================================
   יצירת שיעור
   body: { user_id, date, start_time }
   ========================================================= */
router.post('/', (req, res) => {
  const { user_id, date, start_time } = req.body;
  if (!user_id || !date || !start_time) {
    return res.status(400).send('user_id, date, start_time נדרשים');
  }

  const hour = parseInt(String(start_time).split(':')[0], 10);
  if (isNaN(hour) || hour < 8 || hour > 20) {
    return res.status(400).send('שעה לא חוקית (08:00–20:00)');
  }

  // A) המשתמש חייב להיות פעיל
  db.query(`SELECT active FROM users WHERE user_id=? LIMIT 1`, [user_id], (e0, r0) => {
    if (e0) return res.status(500).send('שגיאה בבדיקת משתמש');
    if (!r0?.length) return res.status(404).send('משתמש לא נמצא');
    if (r0[0].active === 0) return res.status(403).send('החשבון שלך לא פעיל – פנה למורה');

    // B) חסימה אם יש ≥2 שיעורים נלמדים שלא שולמו
    db.query(
      `SELECT COUNT(*) AS unpaid_count
       FROM lessons l
       WHERE l.user_id = ?
         AND (
           l.status = 'completed'
           OR (l.status = 'scheduled' AND TIMESTAMP(l.date, COALESCE(l.end_time, ADDTIME(l.start_time,'01:00:00'))) <= NOW())
         )
         AND l.status NOT IN ('cancelled_by_student','cancelled_by_teacher')
         AND NOT EXISTS (
           SELECT 1
           FROM payments p
           WHERE p.lesson_id = l.id
             AND p.user_id   = l.user_id
             AND p.status IN ('approved','succeeded')
         )`,
      [user_id],
      (errCheck, rowsCheck) => {
        if (errCheck) return res.status(500).send('שגיאה בבדיקת חובות');
        if ((rowsCheck?.[0]?.unpaid_count || 0) >= 2) {
          return res.status(403).send('לא ניתן לקבוע שיעור נוסף — יש לשלם על כל השיעורים הקודמים');
        }

        // 1) בדיקת חסימה (blocks)
        db.query(
          `SELECT 1 FROM blocks WHERE date=? AND start_time=? LIMIT 1`,
          [date, start_time],
          (e1, r1) => {
            if (e1) return res.status(500).send('שגיאה בבדיקת חסימה');
            if (r1.length) return res.status(409).send('השעה חסומה (סגורה)');

            // 2) כבר נקבע לתלמיד שיעור באותו יום?
            db.query(
              `SELECT 1 FROM lessons
               WHERE user_id=? AND date=? AND status='scheduled' LIMIT 1`,
              [user_id, date],
              (e2, r2) => {
                if (e2) return res.status(500).send('שגיאה בבדיקת שיעור קיים לאותו יום');
                if (r2.length) return res.status(400).send('כבר נקבע לך שיעור ביום זה');

                // 3) השעה תפוסה?
                db.query(
                  `SELECT 1 FROM lessons
                   WHERE date=? AND start_time=? AND status='scheduled' LIMIT 1`,
                  [date, start_time],
                  (e3, r3) => {
                    if (e3) return res.status(500).send('שגיאה בבדיקת שעה תפוסה');
                    if (r3.length) return res.status(409).send('שעה זו כבר תפוסה');

                    // 4) שמירה
                    const [h, m = '00'] = String(start_time).split(':');
                    const end_time = String(parseInt(h, 10) + 1).padStart(2, '0') + ':' + m;

                    db.query(
                      `INSERT INTO lessons (user_id, date, start_time, end_time, created_at, status)
                       VALUES (?, ?, ?, ?, NOW(), 'scheduled')`,
                      [user_id, date, start_time, end_time],
                      (e4) => {
                        if (e4) {
                          if (e4.code === 'ER_DUP_ENTRY')
                            return res.status(409).send('שעה זו כבר תפוסה');
                          return res.status(500).send('שגיאה בשמירת שיעור');
                        }
                        res.status(201).send('השיעור נקבע בהצלחה');
                      }
                    );
                  }
                );
              }
            );
          }
        );
      }
    );
  });
});

/* =========================================================
   רשימת כל השיעורים (לתצוגת מורה/ניהול)
   ========================================================= */
router.get('/', (req, res) => {
  const sql = `
    SELECT
      l.id, l.user_id, l.date, l.start_time, l.end_time, l.status,
      u.name AS student_name
    FROM lessons l
    JOIN users u ON u.user_id = l.user_id
    ORDER BY l.date DESC, l.start_time DESC, l.id DESC
  `;
  db.query(sql, (err, rows) => {
    if (err) return res.status(500).send('שגיאה בשליפת שיעורים');
    res.json(rows || []);
  });
});

/* =========================================================
   “השיעורים שלי” (לפי תלמיד)
   ========================================================= */
router.get('/user/:userId', (req, res) => {
  const { userId } = req.params;
  db.query(
    `SELECT id, date, start_time, end_time, status, paid_status
     FROM lessons
     WHERE user_id=?
     ORDER BY date DESC, start_time DESC`,
    [userId],
    (err, rows) =>
      err
        ? res.status(500).send('שגיאה בשליפת שיעורים')
        : res.json(rows || [])
  );
});

/* =========================================================
   שיעורי יום מסוים (לתצוגת מורה)
   ========================================================= */
router.get('/by-date/:date', (req, res) => {
  const { date } = req.params;
  db.query(
    `SELECT 
       l.id,
       l.user_id,
       u.name    AS student_name,
       u.address AS student_address,
       l.date,
       l.start_time,
       l.end_time,
       l.status
     FROM lessons l
     JOIN users u ON u.user_id = l.user_id
     WHERE l.date = ? AND l.status='scheduled'
     ORDER BY l.start_time`,
    [date],
    (err, rows) =>
      err
        ? res.status(500).send('שגיאה בשליפת שיעורים')
        : res.json(rows || [])
  );
});

/* =========================================================
   היסטוריית שיעורים למורה (כולל סטטוס תשלום)
   ========================================================= */
router.get('/history/teacher', (req, res) => {
  const sql = `
    SELECT
      l.id,
      l.user_id,
      u.name AS student_name,
      l.date,
      l.start_time,
      l.end_time,
      l.status AS lesson_status,
      CASE
        WHEN l.paid_status = 'paid' THEN 'paid'
        WHEN p.id IS NOT NULL THEN 'paid'
        ELSE 'unpaid'
      END AS payment_status
    FROM lessons l
    JOIN users u ON u.user_id = l.user_id
    LEFT JOIN payments p
      ON p.lesson_id = l.id
     AND p.status IN ('approved','succeeded')
    ORDER BY l.date DESC, l.start_time DESC, l.id DESC
  `;
  db.query(sql, (err, rows) => {
    if (err) return res.status(500).send('שגיאה בשליפת היסטוריה');
    res.json(rows || []);
  });
});

/* =========================================================
   שליחת מיילים בעת ביטול
   ========================================================= */
function notifyCancellation(by, lesson, cb) {
  if (by === 'teacher') {
    const to = lesson.student_email;
    if (!to) return cb();
    sendMail({
      to,
      subject: 'ביטול שיעור – מורה נהיגה',
      html: `
        <p>שלום ${lesson.student_name || ''},</p>
        <p>המורה ביטל את השיעור שתואם ל־${lessonTimeHeb(lesson)}.</p>
        <p>ניתן לקבוע מועד חלופי באפליקציה.</p>
      `,
    })
      .then(() => cb())
      .catch(() => cb());
  } else {
    teacherEmail((e, tEmail) => {
      if (e || !tEmail) return cb();
      sendMail({
        to: tEmail,
        subject: 'ביטול שיעור ע״י תלמיד',
        html: `
          <p>התלמיד/ה <strong>${lesson.student_name || lesson.user_id}</strong> ביטל/ה שיעור.</p>
          <p>מועד: ${lessonTimeHeb(lesson)}</p>
          <p>כתובת התלמיד: ${lesson.student_address || '-'}</p>
        `,
      })
        .then(() => cb())
        .catch(() => cb());
    });
  }
}

/* =========================================================
   ביטול שיעור (מורה/תלמיד) – נועל את הסלוט בעזרת blocks
   POST /api/lessons/:id/cancel  body: { by: "teacher" | "student" }
   ========================================================= */
router.post('/:id/cancel', (req, res) => {
  const { id } = req.params;
  const by = String(req.body?.by || '').toLowerCase();
  if (!['teacher', 'student'].includes(by)) {
    return res.status(400).send('חובה לציין by=teacher|student');
  }

  fetchLessonWithStudent(id, (e1, lesson) => {
    if (e1) return res.status(500).send('שגיאה בשליפת שיעור');
    if (!lesson) return res.status(404).send('השיעור לא נמצא');

    const status =
      by === 'teacher' ? 'cancelled_by_teacher' : 'cancelled_by_student';

    updateStatus(id, status, (e2) => {
      if (e2) return res.status(500).send('שגיאה בעדכון סטטוס');

      // נועל את הסלוט כדי שלא ייפתח אוטומטית
      const desc = by === 'teacher'
        ? 'נעילה אחרי ביטול שיעור ע״י מורה'
        : 'נעילה אחרי ביטול שיעור ע״י תלמיד';

      db.query(
        `INSERT IGNORE INTO blocks (date, start_time, end_time, description, source)
         VALUES (?, ?, ?, ?, 'cancel_hold')`,
        [lesson.date, lesson.start_time, lesson.end_time, desc],
        (e3) => {
          if (e3) console.error('failed inserting cancel_hold block:', e3);
          notifyCancellation(by, lesson, () =>
            res.send('השיעור בוטל; השעה ננעלה וניתן לפתוח אותה מחדש בדף המורה')
          );
        }
      );
    });
  });
});

/* =========================================================
   תאימות לאחור: מחיקה ע״י מורה (DELETE) — בפועל מסמן מבוטל ונועל
   ========================================================= */
router.delete('/:id', (req, res) => {
  const { id } = req.params;

  fetchLessonWithStudent(id, (e1, lesson) => {
    if (e1) return res.status(500).send('שגיאה בשליפת שיעור');
    if (!lesson) return res.status(404).send('השיעור לא נמצא');

    updateStatus(id, 'cancelled_by_teacher', (e2) => {
      if (e2) return res.status(500).send('שגיאה בעדכון סטטוס');
      db.query(
        `INSERT IGNORE INTO blocks (date, start_time, end_time, description, source)
         VALUES (?, ?, ?, 'נעילה אחרי ביטול שיעור ע״י מורה', 'cancel_hold')`,
        [lesson.date, lesson.start_time, lesson.end_time],
        () => {}
      );
      notifyCancellation('teacher', lesson, () =>
        res.send('השיעור בוטל ע״י מורה; השעה ננעלה וניתן לפתוח אותה מחדש')
      );
    });
  });
});

/* =========================================================
   סטטיסטיקות לתלמיד: /api/lessons/stats/:userId
   ========================================================= */
router.get('/stats/:userId', (req, res) => {
  const { userId } = req.params;

  const endDT = `
    TIMESTAMP(
      l.date,
      COALESCE(l.end_time, ADDTIME(l.start_time,'01:00:00'))
    )
  `;

  const learnedExpr = `
    (
      l.status = 'completed' OR
      (l.status = 'scheduled' AND ${endDT} <= NOW())
    )
    AND l.status NOT IN ('cancelled_by_student','cancelled_by_teacher')
  `;

  const paidBool = `
    CASE
      WHEN l.paid_status = 'paid'
        OR EXISTS (
             SELECT 1
             FROM payments p
             WHERE p.lesson_id = l.id
               AND p.user_id   = l.user_id
               AND p.status IN ('approved','succeeded')
           )
      THEN 1 ELSE 0
    END
  `;

  const futureExpr = `(l.status='scheduled' AND ${endDT} > NOW())`;

  const sql = `
    SELECT
      SUM(CASE WHEN ${learnedExpr} THEN 1 ELSE 0 END) AS learned_lessons,
      SUM(CASE WHEN l.status='cancelled_by_student' THEN 1 ELSE 0 END) AS cancelled_by_student,
      SUM(CASE WHEN l.status='cancelled_by_teacher' THEN 1 ELSE 0 END) AS cancelled_by_teacher,
      SUM(CASE WHEN ${futureExpr} THEN 1 ELSE 0 END) AS future_lessons,
      SUM(CASE WHEN ${learnedExpr} AND (${paidBool}) = 1 THEN 1 ELSE 0 END) AS learned_paid,
      SUM(CASE WHEN ${learnedExpr} AND (${paidBool}) = 0 THEN 1 ELSE 0 END) AS learned_unpaid,
      ROUND(
        SUM(
          CASE
            WHEN ${learnedExpr}
            THEN TIME_TO_SEC(
                   TIMEDIFF(
                     COALESCE(l.end_time, ADDTIME(l.start_time,'01:00:00')),
                     l.start_time
                   )
                 )/3600
            ELSE 0
          END
        ), 2
      ) AS total_hours,
      COALESCE((
        SELECT CAST(SUM(CAST(p.amount AS DECIMAL(10,2))) AS DECIMAL(10,2))
        FROM payments p
        JOIN lessons lx ON lx.id = p.lesson_id
        WHERE lx.user_id = l.user_id
          AND p.status IN ('approved','succeeded')
      ), 0) AS total_paid
    FROM lessons l
    WHERE l.user_id = ?;
  `;

  db.query(sql, [userId], (err, rows) => {
    if (err) {
      console.error('stats error:', err);
      return res.status(500).send('DB error');
    }
    res.json(rows?.[0] || {
      learned_lessons: 0,
      cancelled_by_student: 0,
      cancelled_by_teacher: 0,
      future_lessons: 0,
      learned_paid: 0,
      learned_unpaid: 0,
      total_hours: 0,
      total_paid: 0,
    });
  });
});

/* =========================================================
   סיכום למורה לפי טווח תאריכים
   GET /api/lessons/summary/teacher?from=YYYY-MM-DD&to=YYYY-MM-DD
   - learned_count: מספר שיעורים שנלמדו בתקופה (לפי תאריך השיעור)
   - total_hours: שעות הוראה מצטברות בתקופה (נלמד בלבד)
   - revenue_by_payment: סכום הכנסות לפי תאריך התשלום
   - revenue_by_lesson:  סכום הכנסות לפי תאריך השיעור
   - potential: learned_count × LESSON_PRICE_ILS
   - gap: potential - revenue_by_lesson  (לא פחות מ-0)
   - collection_rate: revenue_by_lesson / potential (0..1)
   - students: active/inactive + רשימת חסומים (≥2 חובות)
   ========================================================= */
router.get('/summary/teacher', (req, res) => {
  const from = String(req.query.from || '').slice(0, 10);
  const to   = String(req.query.to   || '').slice(0, 10);
  if (!from || !to) {
    return res.status(400).json({ ok: false, message: 'חובה לספק from ו-to בפורמט YYYY-MM-DD' });
  }

  const LESSON_PRICE_ILS = Number(process.env.LESSON_PRICE_ILS || 100);

  const endDT = `
    TIMESTAMP(
      l.date,
      COALESCE(l.end_time, ADDTIME(l.start_time,'01:00:00'))
    )
  `;
  const learnedExpr = `
    (
      l.status = 'completed'
      OR (l.status = 'scheduled' AND ${endDT} <= NOW())
    )
    AND l.status NOT IN ('cancelled_by_student','cancelled_by_teacher')
  `;

  const sqlLearned = `
    SELECT COUNT(*) AS learned_count
    FROM lessons l
    WHERE ${learnedExpr} AND l.date BETWEEN ? AND ?
  `;

  const sqlHours = `
    SELECT ROUND(SUM(
      CASE WHEN ${learnedExpr} AND l.date BETWEEN ? AND ?
      THEN TIME_TO_SEC(TIMEDIFF(COALESCE(l.end_time, ADDTIME(l.start_time,'01:00:00')), l.start_time))/3600
      ELSE 0 END
    ), 2) AS total_hours
    FROM lessons l
  `;

  const sqlRevenuePayment = `
    SELECT COALESCE(SUM(p.amount), 0) AS revenue
    FROM payments p
    WHERE p.status IN ('approved','succeeded')
      AND DATE(p.paid_at) BETWEEN ? AND ?
  `;

  const sqlRevenueLesson = `
    SELECT COALESCE(SUM(p.amount), 0) AS revenue
    FROM payments p
    JOIN lessons l ON l.id = p.lesson_id
    WHERE p.status IN ('approved','succeeded')
      AND l.date BETWEEN ? AND ?
  `;

  const sqlStudentsStatus = `
    SELECT
      SUM(CASE WHEN active=1 THEN 1 ELSE 0 END) AS active_count,
      SUM(CASE WHEN active=0 THEN 1 ELSE 0 END) AS inactive_count
    FROM users
    WHERE role='student'
  `;

  const sqlBlocked = `
    SELECT u.user_id, u.name, u.email, COUNT(*) AS unpaid_count
    FROM lessons l
    JOIN users u ON u.user_id = l.user_id
    WHERE u.role='student'
      AND (
        l.status = 'completed'
        OR (l.status='scheduled' AND ${endDT} <= NOW())
      )
      AND l.status NOT IN ('cancelled_by_student','cancelled_by_teacher')
      AND NOT EXISTS (
        SELECT 1 FROM payments p
        WHERE p.lesson_id = l.id
          AND p.user_id = l.user_id
          AND p.status IN ('approved','succeeded')
      )
    GROUP BY u.user_id, u.name, u.email
    HAVING COUNT(*) >= 2
    ORDER BY unpaid_count DESC, u.name ASC
  `;

  db.query(sqlLearned, [from, to], (e1, r1) => {
    if (e1) return res.status(500).json({ ok: false, message: 'DB error (learned)' });
    const learned_count = Number(r1?.[0]?.learned_count || 0);

    db.query(sqlHours, [from, to], (eH, rH) => {
      if (eH) return res.status(500).json({ ok: false, message: 'DB error (hours)' });
      const total_hours = Number(rH?.[0]?.total_hours || 0);

      db.query(sqlRevenuePayment, [from, to], (e2, r2) => {
        if (e2) return res.status(500).json({ ok: false, message: 'DB error (rev pay)' });
        const revenue_by_payment = Number(r2?.[0]?.revenue || 0);

        db.query(sqlRevenueLesson, [from, to], (e3, r3) => {
          if (e3) return res.status(500).json({ ok: false, message: 'DB error (rev lesson)' });
          const revenue_by_lesson = Number(r3?.[0]?.revenue || 0);

          db.query(sqlStudentsStatus, (e4, r4) => {
            if (e4) return res.status(500).json({ ok: false, message: 'DB error (students status)' });
            const active_count   = Number(r4?.[0]?.active_count || 0);
            const inactive_count = Number(r4?.[0]?.inactive_count || 0);

            db.query(sqlBlocked, (e5, blockedRows=[]) => {
              if (e5) return res.status(500).json({ ok: false, message: 'DB error (blocked)' });

              // חישובי "גובה מול פוטנציאל"
              const potential = Number((learned_count || 0) * LESSON_PRICE_ILS);
              const gapRaw = potential - revenue_by_lesson;
              const gap = gapRaw > 0 ? Number(gapRaw) : 0;
              const collection_rate = potential > 0 ? Number(revenue_by_lesson / potential) : 0;

              res.json({
                ok: true,
                from, to,
                learned_count,
                total_hours,
                lesson_price: LESSON_PRICE_ILS,
                potential,
                revenue_by_payment,
                revenue_by_lesson,
                revenue: revenue_by_payment, // תאימות לאחור
                gap,
                collection_rate,
                currency: 'ILS',
                students: {
                  active_count,
                  inactive_count,
                  blocked_count: blockedRows.length || 0,
                  blocked_students: blockedRows
                }
              });
            });
          });
        });
      });
    });
  });
});



module.exports = router;
