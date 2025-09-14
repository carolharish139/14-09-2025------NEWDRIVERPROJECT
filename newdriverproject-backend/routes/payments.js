// routes/payments.js
const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const db = require('../db');
const { sendMail } = require('../utils/mailer');
const PDFDocument = require('pdfkit');

const LESSON_PRICE_ILS = Number(process.env.LESSON_PRICE_ILS || 100);
const VAT_RATE = Number(process.env.VAT_RATE ?? 18); // ברירת מחדל למע״מ

// פרטי עסק
const BIZ = {
  name: process.env.BUSINESS_NAME || 'NewDriverProject',
  vatId: process.env.BUSINESS_VAT_ID || '',
  address: process.env.BUSINESS_ADDRESS || '',
  email: process.env.BUSINESS_EMAIL || '',
  phone: process.env.BUSINESS_PHONE || '',
};

/* ===== פונטים עבריים ===== */
const FONT_REG_PRIMARY   = path.join(__dirname, '..', 'assets', 'fonts', 'NotoSansHebrew-Regular.ttf');
const FONT_BOLD_PRIMARY  = path.join(__dirname, '..', 'assets', 'fonts', 'NotoSansHebrew-Bold.ttf');
const FONT_REG_FALLBACK  = path.join(__dirname, '..', 'assets', 'fonts', 'NotoSansHebrew_Condensed-Regular.ttf');
const FONT_BOLD_FALLBACK = path.join(__dirname, '..', 'assets', 'fonts', 'NotoSansHebrew_Condensed-Bold.ttf');

function registerHebrewFonts(doc) {
  let regPath  = fs.existsSync(FONT_REG_PRIMARY)  ? FONT_REG_PRIMARY  : null;
  let boldPath = fs.existsSync(FONT_BOLD_PRIMARY) ? FONT_BOLD_PRIMARY : null;

  if (!regPath || !boldPath) {
    if (fs.existsSync(FONT_REG_FALLBACK) && fs.existsSync(FONT_BOLD_FALLBACK)) {
      regPath  = FONT_REG_FALLBACK;
      boldPath = FONT_BOLD_FALLBACK;
      console.warn('Using fallback Hebrew fonts (Condensed).');
    }
  }
  if (!regPath || !boldPath) {
    throw new Error('Hebrew fonts not found in assets/fonts.');
  }

  doc.registerFont('He', fs.readFileSync(regPath));
  doc.registerFont('He-Bold', fs.readFileSync(boldPath));
}

/* ===== עזרי עימוד/כספים ===== */
const LTR = '\u200E';
const ltr = (s) => `${LTR}${String(s)}${LTR}`;

const COLS = { desc: 280, qty: 60, total: 140, gap: 12 };

function heDate(d) {
  try { return new Date(d).toLocaleDateString('he-IL', { day:'2-digit', month:'2-digit', year:'numeric' }); }
  catch { return String(d); }
}
function moneyMinor(n) { return `${ltr((Number(n||0)/100).toFixed(2))} ₪`; }

/* ===== מספור חשבוניות לשנה ===== */
function nextInvoiceNumber(cb) {
  const year = new Date().getFullYear();
  db.query(
    `SELECT invoice_number FROM invoices WHERE invoice_number LIKE ? ORDER BY id DESC LIMIT 1`,
    [`INV-${year}-%`],
    (e, rows) => {
      if (e) return cb(e);
      const last = rows?.[0]?.invoice_number || `INV-${year}-000000`;
      const n = parseInt(last.split('-').pop(), 10) + 1;
      cb(null, `INV-${year}-${String(n).padStart(6, '0')}`);
    }
  );
}

/* ===== בניית PDF עברי מסודר (Buffer) ===== */
function buildInvoicePDFBuffer({ invoice, items, student }, cb) {
  try {
    const doc = new PDFDocument({ margin: 40 });
    const chunks = [];
    doc.on('data', (d) => chunks.push(d));
    doc.on('end',  () => cb(null, Buffer.concat(chunks)));

    registerHebrewFonts(doc);
    doc.font('He').fillColor('#111827');

    const pageW   = doc.page.width;
    const marginL = doc.page.margins.left;
    const marginR = doc.page.margins.right;
    const usableW = pageW - marginL - marginR;
    const rightX  = pageW - marginR;

    const baseText = { align:'right', width: usableW, lineGap: 2, characterSpacing: 0.25, paragraphGap: 2 };

    // פרטי העסק
    doc.font('He-Bold').fontSize(20).text(BIZ.name, baseText);
    doc.font('He').fontSize(11);
    if (BIZ.vatId)   doc.text(BIZ.vatId, baseText);
    if (BIZ.address) doc.text(BIZ.address, baseText);
    const contact = [BIZ.email, BIZ.phone].filter(Boolean).join(' • ');
    if (contact) doc.text(contact, baseText);

    doc.moveDown(0.8);
    doc.moveTo(marginL, doc.y).lineTo(pageW - marginR, doc.y).strokeColor('#e5e7eb').stroke();
    doc.moveDown(0.8);

    // כותרת חשבונית
    doc.font('He-Bold').fontSize(18).text('חשבונית', baseText);
    doc.font('He-Bold').fontSize(16).text(ltr(invoice.invoice_number), baseText);
    doc.moveDown(0.2);
    doc.font('He').fontSize(11).text(ltr(heDate(invoice.issue_date)), baseText); // רק התאריך

    // פרטי לקוח
    doc.moveDown(0.6);
    doc.font('He-Bold').fontSize(12).text('לחיוב:', baseText);
    doc.font('He').fontSize(11);
    if (student?.name)    doc.text(student.name, baseText);
    if (student?.address) doc.text(student.address, baseText);
    if (student?.email)   doc.text(student.email, baseText);

    doc.moveDown(0.6);
    doc.moveTo(marginL, doc.y).lineTo(pageW - marginR, doc.y).strokeColor('#e5e7eb').stroke();
    doc.moveDown(0.6);

    // טבלה (ללא "מחיר יחידה")
    const startY = doc.y;
    const colX = {
      total: rightX - COLS.total,
      qty:   rightX - (COLS.total + COLS.gap + COLS.qty),
      desc:  rightX - (COLS.total + COLS.gap + COLS.qty + COLS.gap + COLS.desc),
    };

    doc.font('He-Bold').fontSize(12);
    doc.text('פירוט',  colX.desc,  startY, { width: COLS.desc,  align:'right', characterSpacing: 0.25 });
    doc.text('כמות',   colX.qty,   startY, { width: COLS.qty,   align:'right', characterSpacing: 0.25 });
    doc.text('סכום',   colX.total, startY, { width: COLS.total, align:'right', characterSpacing: 0.25 });

    const headerBottomY = Math.max(doc.y, startY + doc.heightOfString('כותרת', { width: COLS.desc })) + 4;
    doc.moveTo(marginL, headerBottomY).lineTo(pageW - marginR, headerBottomY).strokeColor('#cbd5e1').stroke();

    let y = headerBottomY + 6;
    doc.font('He').fontSize(11).fillColor('#1f2937');

    (items || []).forEach((it) => {
      const rowH = Math.max(
        doc.heightOfString(it.description || '', { width: COLS.desc }),
        doc.heightOfString(ltr(String(it.qty || 1)), { width: COLS.qty }),
        doc.heightOfString(moneyMinor(it.line_total_minor), { width: COLS.total })
      );

      doc.text(it.description || '',             colX.desc,  y, { width: COLS.desc,  align:'right', lineGap: 2, characterSpacing: 0.25 });
      doc.text(ltr(String(it.qty || 1)),        colX.qty,   y, { width: COLS.qty,   align:'right', lineGap: 2, characterSpacing: 0.25 });
      doc.text(moneyMinor(it.line_total_minor), colX.total, y, { width: COLS.total, align:'right', lineGap: 2, characterSpacing: 0.25 });

      y += rowH + 6;
      doc.y = y;
    });

    doc.moveTo(marginL, doc.y).lineTo(pageW - marginR, doc.y).strokeColor('#e5e7eb').stroke();
    doc.moveDown(0.6);

    // סיכומים — מציגים רק מע״מ (אם יש)
    const label = (t) => doc.font('He').fontSize(11).fillColor('#374151')
      .text(t, rightX - (COLS.total + COLS.gap + COLS.qty), doc.y,
        { width: COLS.qty + COLS.gap + COLS.total, align:'right', characterSpacing: 0.25 });
    const value = (t) => doc.font('He').fontSize(11).fillColor('#111827')
      .text(t, rightX - COLS.total, doc.y, { width: COLS.total, align:'right', characterSpacing: 0.25 });

    if (Number(invoice.vat_rate) > 0) {
      label(`מע״מ (${ltr(String(invoice.vat_rate))}%):`);
      value(moneyMinor(invoice.vat_minor));
      doc.moveDown(0.2);
    }

    doc.moveDown(0.8);
    doc.moveTo(marginL, doc.y).lineTo(pageW - marginR, doc.y).strokeColor('#e5e7eb').stroke();
    doc.moveDown(0.5);

    doc.font('He').fontSize(10).fillColor('#4b5563')
      .text('תודה שבחרת ללמוד אצלנו. לשאלות לגבי החשבונית ניתן להשיב למייל.',
        { align:'right', width: usableW, characterSpacing: 0.25 });

    doc.end();
  } catch (e) {
    cb(e);
  }
}

/* ===== יצירת חשבונית אחרי תשלום =====
   amount_minor: נטו (אם לא מוסרים ערכים מחושבים מראש)
   ניתן להעביר total_minor_precalc ו-vat_minor_precalc כדי לקבע שהברוטו יתאים בדיוק לתשלום שהתקבל.
*/
function createInvoiceAfterPayment({
  user_id, lesson_id, payment_id,
  amount_minor,              // נטו (אם לא מוסרים ערכים מחושבים מראש)
  description,
  vat_rate = 0,
  total_minor_precalc,       // אופציונלי: ברוטו מחושב מראש
  vat_minor_precalc          // אופציונלי: מע״מ מחושב מראש
}, cb) {
  const subtotal = amount_minor;

  let vatMinor, total;
  if (typeof total_minor_precalc === 'number' && typeof vat_minor_precalc === 'number') {
    total   = total_minor_precalc;
    vatMinor = vat_minor_precalc;
  } else {
    vatMinor = Math.round(subtotal * (Number(vat_rate)/100));
    total = subtotal + vatMinor;
  }

  nextInvoiceNumber((err, invoiceNumber) => {
    if (err) return cb(err);

    db.query(
      `INSERT INTO invoices (invoice_number, user_id, lesson_id, payment_id, issue_date, currency,
        subtotal_minor, vat_rate, vat_minor, total_minor, status, notes)
       VALUES (?, ?, ?, ?, CURDATE(), 'ILS', ?, ?, ?, ?, 'paid', NULL)`,
      [invoiceNumber, user_id, lesson_id || null, payment_id || null,
       subtotal, vat_rate, vatMinor, total],
      (e1, result) => {
        if (e1) return cb(e1);
        const invoice_id = result.insertId;

        const item = {
          description: description || 'שיעור נהיגה (60 דק׳)',
          qty: 1,
          unit_price_minor: subtotal, // נטו לשמירה
          line_total_minor: total,    // ברוטו לשורה (מה שהתלמיד שילם)
        };

        db.query(
          `INSERT INTO invoice_items (invoice_id, description, qty, unit_price_minor, line_total_minor)
           VALUES (?, ?, ?, ?, ?)`,
          [invoice_id, item.description, item.qty, item.unit_price_minor, item.line_total_minor],
          (e2) => {
            if (e2) return cb(e2);

            db.query(`SELECT * FROM invoices WHERE id=?`, [invoice_id], (e3, invRows) => {
              if (e3 || !invRows?.length) return cb(e3 || new Error('invoice not found'));
              const invoice = invRows[0];
              db.query(`SELECT * FROM invoice_items WHERE invoice_id=?`, [invoice_id], (e4, itemsRows=[]) => {
                if (e4) return cb(e4);
                db.query(`SELECT name, email, address FROM users WHERE user_id=? LIMIT 1`, [user_id], (e5, uRows=[]) => {
                  if (e5) return cb(e5);
                  cb(null, { invoice, items: itemsRows, student: uRows[0] || {} });
                });
              });
            });
          }
        );
      }
    );
  });
}

/* ===== תשלום → חשבונית → PDF → מייל ===== */
router.post('/record', (req, res) => {
  const { lesson_id, user_id, paypal_order_id } = req.body || {};
  if (!lesson_id || !user_id) {
    return res.status(400).json({ ok: false, message: 'lesson_id ו-user_id נדרשים' });
  }

  // זהו הסכום ששולם בפועל (ברוטו)
  const amount = Number(req.body?.amount || LESSON_PRICE_ILS); // ₪
  const gross_minor = Math.round(amount * 100);                 // באגורות
  const currency = 'ILS';

  // שמירה בטבלת payments – כמו שהיה
  const sql = `
    INSERT INTO payments (lesson_id, user_id, amount, currency, paypal_order_id, status)
    VALUES (?, ?, ?, ?, ?, 'approved')
    ON DUPLICATE KEY UPDATE
      amount=VALUES(amount),
      currency=VALUES(currency),
      paypal_order_id=VALUES(paypal_order_id),
      status='approved'
  `;

  db.query(sql, [lesson_id, user_id, amount, currency, paypal_order_id || null], (err, result) => {
    if (err) {
      console.error('payments/record insert error:', err);
      return res.status(500).json({ ok: false, message: 'DB error' });
    }

    const payment_id = result?.insertId || null;
    db.query(`UPDATE lessons SET paid_status='paid' WHERE id=?`, [lesson_id], () => {});

    // חישוב נטו ומע״מ באופן שמבטיח: נטו + מע״מ = ברוטו בדיוק
    const net_minor = Math.round(gross_minor / (1 + VAT_RATE / 100));
    const vat_minor = gross_minor - net_minor;

    createInvoiceAfterPayment(
      {
        user_id,
        lesson_id,
        payment_id,
        amount_minor: net_minor,             // נטו
        description: 'שיעור נהיגה (60 דק׳)',
        vat_rate: VAT_RATE,
        total_minor_precalc: gross_minor,    // ברוטו כפי ששולם
        vat_minor_precalc: vat_minor         // ההפרש (ללא כפל עיגול)
      },
      (invErr, data) => {
        if (invErr) {
          console.error('createInvoiceAfterPayment error:', invErr);
          return res.json({ ok: true, invoice_created: false });
        }

        buildInvoicePDFBuffer(data, (pdfErr, pdfBuffer) => {
          if (pdfErr) {
            console.error('buildInvoicePDFBuffer error:', pdfErr);
            return res.json({ ok: true, invoice_created: true, sent_mail: false });
          }

          const studentEmail = data.student?.email;
          const studentName  = data.student?.name || '';
          if (!studentEmail) {
            console.warn('No student email for invoice, skipping mail');
            return res.json({ ok: true, invoice_created: true, sent_mail: false });
          }

          const totalILS = (Number(data.invoice?.total_minor || 0) / 100).toFixed(2);

          sendMail({
            to: studentEmail,
            cc: BIZ.email || undefined,
            replyTo: BIZ.email || undefined,
            subject: `חשבונית ${data.invoice.invoice_number} — ${BIZ.name}`,
            html: `
              <div style="direction:rtl;font-family:Arial,sans-serif">
                <h2 style="margin:0 0 10px">${BIZ.name}</h2>
                <p style="margin:0 0 6px">${BIZ.vatId || ''}</p>
                <p style="margin:0 0 14px">${BIZ.address || ''}${BIZ.phone ? ' • ' + BIZ.phone : ''}${BIZ.email ? ' • ' + BIZ.email : ''}</p>
                <hr style="border:none;border-top:1px solid #eee;margin:12px 0"/>
                <p>שלום ${studentName},</p>
                <p>מצורפת חשבונית על סך ${totalILS} ₪ עבור שיעור נהיגה. מספר חשבונית <b>${data.invoice.invoice_number}</b>.</p>
                <p>תודה ובהצלחה בלמידה! 🚗</p>
              </div>
            `,
            attachments: [
              {
                filename: `${data.invoice.invoice_number}.pdf`,
                content: pdfBuffer,
                contentType: 'application/pdf',
              },
            ],
          })
            .then(() => res.json({ ok: true, invoice_created: true, sent_mail: true }))
            .catch((e) => {
              console.error('sendMail invoice error:', e?.response || e?.message || e);
              res.json({ ok: true, invoice_created: true, sent_mail: false });
            });
        });
      }
    );
  });
});

/* ===== APIs נוספים ===== */

// לתלמיד: מזהי שיעורים ששולמו
router.get('/by-user/:userId', (req, res) => {
  db.query(
    `SELECT lesson_id FROM payments WHERE user_id=? AND status IN ('approved','succeeded')`,
    [req.params.userId],
    (err, rows) => {
      if (err) return res.status(500).json({ ok: false, message: 'DB error' });
      res.json({ ok: true, paidLessonIds: rows.map((r) => r.lesson_id) });
    }
  );
});

// למורה: רשימת תשלומים
router.get('/', (req, res) => {
  const sql = `
    SELECT p.*, l.date, l.start_time, l.end_time, u.name AS student_name
    FROM payments p
    JOIN lessons l ON l.id = p.lesson_id
    JOIN users   u ON u.user_id = p.user_id
    ORDER BY p.paid_at DESC, p.id DESC
  `;
  db.query(sql, (err, rows) => {
    if (err) return res.status(500).json({ ok: false, message: 'DB error' });
    res.json(rows);
  });
});

module.exports = router;
