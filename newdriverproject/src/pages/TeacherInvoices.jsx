import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import TeacherSideMenu from '../components/TeacherSideMenu';
import { notify } from '../utils/alerts';
import '../styles/TeacherInvoices.css';

/** תאריך קריא בעברית */
const fmtDate = (d) => {
  try {
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return d || '';
    return dt.toLocaleDateString('he-IL', { year: 'numeric', month: '2-digit', day: '2-digit' });
  } catch {
    return d || '';
  }
};

/** סכום בש״ח עם 2 ספרות אחרי הנקודה */
const fmtILS = (minor) =>
  (Number(minor || 0) / 100).toLocaleString('he-IL', {
    style: 'currency',
    currency: 'ILS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function TeacherInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    name: '',   // חיפוש לפי שם תלמיד
    from: '',
    to: '',
  });

  /** שליפה מהשרת (ללא סינון סטטוס) */
  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const res = await axios.get('http://localhost:3001/api/invoices');
      setInvoices(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      console.error(e);
      notify.error('שגיאה בשליפת חשבוניות');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** סינון לקוח לפי שם תלמיד */
  const visibleInvoices = useMemo(() => {
    const q = (filters.name || '').trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter((inv) =>
      String(inv.student_name || '').toLowerCase().includes(q)
    );
  }, [invoices, filters.name]);

  /** סיכום לפי הרשימה הגלויה לאחר הסינון */
  const totalSum = useMemo(
    () => visibleInvoices.reduce((s, i) => s + Number(i.total_minor || 0), 0),
    [visibleInvoices]
  );

  const markPaid = async (id) => {
    try {
      await axios.post(`http://localhost:3001/api/invoices/${id}/mark-paid`);
      notify.toast('החשבונית סומנה כשולמה', 'success');
      fetchInvoices();
    } catch {
      notify.error('שגיאה בעדכון סטטוס');
    }
  };

  const openPDF = (id) => {
    window.open(`http://localhost:3001/api/invoices/${id}/pdf`, '_blank');
  };

  const exportCSV = () => {
    window.open(`http://localhost:3001/api/invoices/export/csv`, '_blank');
  };

  return (
    <div className="teacher-invoices-page">
      <TeacherSideMenu />

      <div className="teacher-invoices-content">
        <h2>חשבוניות</h2>

        {/* סרגל סינון */}
        <div className="inv-filters">
          <div className="row">
            <label>שם תלמיד</label>
            <input
              // בלי טקסט לדוגמה
              placeholder=""
              value={filters.name}
              onChange={(e) => setFilters({ ...filters, name: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && fetchInvoices()}
            />
          </div>

          {/* אם תממש טווח תאריכים בשרת, שחרר את השדות הבאים:
          <div className="row">
            <label>מ־תאריך</label>
            <input type="date" value={filters.from} onChange={(e)=>setFilters({...filters, from: e.target.value})}/>
          </div>
          <div className="row">
            <label>עד־תאריך</label>
            <input type="date" value={filters.to} onChange={(e)=>setFilters({...filters, to: e.target.value})}/>
          </div>
          */}

          <div className="row actions">
            <button onClick={fetchInvoices} disabled={loading}>
              {loading ? 'טוען…' : 'סינון'}
            </button>
            <button className="secondary" onClick={exportCSV}>
              יצוא CSV
            </button>
          </div>
        </div>

        {/* תקציר סכום */}
        <div className="inv-summary">
          <span>סה״כ חשבוניות בתצוגה:</span>
          <strong>{fmtILS(totalSum)}</strong>
        </div>

        {/* טבלה */}
        <div className="inv-table-wrap">
          <table className="inv-table">
            <thead>
              <tr>
                <th>#</th>
                <th>מס׳ חשבונית</th>
                <th>תאריך</th>
                <th>תלמיד</th>
                <th>סכום</th>
                <th>סטטוס</th>
                <th>פעולות</th>
              </tr>
            </thead>
            <tbody>
              {visibleInvoices.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center' }}>
                    {loading ? 'טוען…' : 'אין חשבוניות'}
                  </td>
                </tr>
              ) : (
                visibleInvoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>{inv.id}</td>
                    <td>{inv.invoice_number}</td>
                    <td>{fmtDate(inv.issue_date)}</td>
                    <td>{inv.student_name}</td>
                    <td>{fmtILS(inv.total_minor)}</td>
                    <td>
                      <span className={`status-badge ${inv.status}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="actions-cell">
                      <button onClick={() => openPDF(inv.id)}>PDF</button>
                      {inv.status !== 'paid' && (
                        <button className="success" onClick={() => markPaid(inv.id)}>
                          סמן כשולם
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
}

export default TeacherInvoices;
