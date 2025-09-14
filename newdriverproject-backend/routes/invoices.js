// routes/invoices.js
const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const db = require('../db');
const PDFDocument = require('pdfkit');

// פרטי עסק
const BIZ = {
  name: process.env.BUSINESS_NAME || 'NewDriverProject',
  vatId: process.env.BUSINESS_VAT_ID || '',
  address: process.env.BUSINESS_ADDRESS || '',
  email: process.env.BUSINESS_EMAIL || '',
  phone: process.env.BUSINESS_PHONE || '',
};

/* ===== פונטים ===== */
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

/* ===== רשימה ===== */
router.get('/', (req, res) => {
  const { status, user_id } = req.query;
  let sql = `
    SELECT i.*, u.name AS student_name, u.email AS student_email
    FROM invoices i
    JOIN users u ON u.user_id = i.user_id
    WHERE 1=1
  `;
  const params = [];
  if (status) sql += ` AND i.status=?`, params.push(status);
  if (user_id) sql += ` AND i.user_id=?`, params.push(user_id);
  sql += ` ORDER BY i.issue_date DESC, i.id DESC`;

  db.query(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ ok: false, message: 'DB error' });
    res.json(rows);
  });
});

/* ===== פריט בודד ===== */
router.get('/:id', (req, res) => {
  const id = req.params.id;
  db.query(`SELECT * FROM invoices WHERE id=?`, [id], (e, rows) => {
    if (e) return res.status(500).json({ ok: false });
    if (!rows.length) return res.status(404).json({ ok: false });
    const inv = rows[0];
    db.query(`SELECT * FROM invoice_items WHERE invoice_id=?`, [id], (e2, items=[]) => {
      if (e2) return res.status(500).json({ ok: false });
      res.json({ ...inv, items });
    });
  });
});

/* ===== סימון כשולם ===== */
router.post('/:id/mark-paid', (req, res) => {
  db.query(`UPDATE invoices SET status='paid' WHERE id=?`, [req.params.id], (e) => {
    if (e) return res.status(500).json({ ok: false });
    res.json({ ok: true });
  });
});

/* ===== PDF (RTL/עברית/מספרים) ===== */
router.get('/:id/pdf', (req, res) => {
  const id = req.params.id;

  db.query(
    `SELECT i.*, u.name AS student_name, u.email AS student_email, u.address AS student_address
     FROM invoices i
     JOIN users u ON u.user_id = i.user_id
     WHERE i.id=? LIMIT 1`,
    [id],
    (e, rows) => {
      if (e || !rows.length) return res.status(404).send('Not found');
      const inv = rows[0];

      db.query(`SELECT * FROM invoice_items WHERE invoice_id=?`, [id], (e2, items=[]) => {
        if (e2) return res.status(500).send('DB error');

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${inv.invoice_number}.pdf"`);

        const doc = new PDFDocument({ margin: 40 });
        doc.pipe(res);

        registerHebrewFonts(doc);
        doc.font('He').fillColor('#111827');

        const pageW   = doc.page.width;
        const marginL = doc.page.margins.left;
        const marginR = doc.page.margins.right;
        const usableW = pageW - marginL - marginR;
        const rightX  = pageW - marginR;

        const baseText = { align:'right', width: usableW, lineGap: 2, characterSpacing: 0.25, paragraphGap: 2 };

        // כותרת עסק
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
        doc.font('He-Bold').fontSize(16).text(ltr(inv.invoice_number), baseText);
        doc.moveDown(0.2);
        doc.font('He').fontSize(11).text(ltr(heDate(inv.issue_date)), baseText); // רק התאריך

        // לקוח
        doc.moveDown(0.6);
        doc.font('He-Bold').fontSize(12).text('לחיוב:', baseText);
        doc.font('He').fontSize(11);
        if (inv.student_name)    doc.text(inv.student_name, baseText);
        if (inv.student_address) doc.text(inv.student_address, baseText);
        if (inv.student_email)   doc.text(inv.student_email, baseText);

        doc.moveDown(0.6);
        doc.moveTo(marginL, doc.y).lineTo(pageW - marginR, doc.y).strokeColor('#e5e7eb').stroke();
        doc.moveDown(0.6);

        // טבלה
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

          doc.text(it.description || '',                 colX.desc,  y, { width: COLS.desc,  align:'right', lineGap: 2, characterSpacing: 0.25 });
          doc.text(ltr(String(it.qty || 1)),            colX.qty,   y, { width: COLS.qty,   align:'right', lineGap: 2, characterSpacing: 0.25 });
          doc.text(moneyMinor(it.line_total_minor),     colX.total, y, { width: COLS.total, align:'right', lineGap: 2, characterSpacing: 0.25 });

          y += rowH + 6;
          doc.y = y;
        });

        doc.moveTo(marginL, doc.y).lineTo(pageW - marginR, doc.y).strokeColor('#e5e7eb').stroke();
        doc.moveDown(0.6);

        // מציגים רק מע״מ (אם יש)
        const label = (t) => doc.font('He').fontSize(11).fillColor('#374151')
          .text(t, rightX - (COLS.total + COLS.gap + COLS.qty), doc.y,
            { width: COLS.qty + COLS.gap + COLS.total, align:'right', characterSpacing: 0.25 });
        const value = (t) => doc.font('He').fontSize(11).fillColor('#111827')
          .text(t, rightX - COLS.total, doc.y, { width: COLS.total, align:'right', characterSpacing: 0.25 });

        if (Number(inv.vat_rate) > 0) {
          label(`מע״מ (${ltr(String(inv.vat_rate))}%):`);
          value(moneyMinor(inv.vat_minor));
          doc.moveDown(0.2);
        }

        doc.moveDown(0.8);
        doc.moveTo(marginL, doc.y).lineTo(pageW - marginR, doc.y).strokeColor('#e5e7eb').stroke();
        doc.moveDown(0.5);

        doc.font('He').fontSize(10).fillColor('#4b5563')
          .text('תודה שבחרת ללמוד אצלנו. לשאלות לגבי החשבונית ניתן להשיב למייל.',
            { align:'right', width: usableW, characterSpacing: 0.25 });

        doc.end();
      });
    }
  );
});

/* ===== יצוא CSV ===== */
router.get('/export/csv', (req, res) => {
  db.query(
    `SELECT invoice_number, issue_date, user_id, subtotal_minor, vat_minor, total_minor, status 
     FROM invoices ORDER BY issue_date DESC, id DESC`,
    (e, rows=[]) => {
      if (e) return res.status(500).send('DB error');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="invoices.csv"');
      res.write('\uFEFF');
      res.write('invoice_number,issue_date,user_id,subtotal,vat,total,status\n');
      rows.forEach(r => {
        res.write(`${r.invoice_number},${heDate(r.issue_date)},${r.user_id},${(r.subtotal_minor/100).toFixed(2)},${(r.vat_minor/100).toFixed(2)},${(r.total_minor/100).toFixed(2)},${r.status}\n`);
      });
      res.end();
    }
  );
});

module.exports = router;
