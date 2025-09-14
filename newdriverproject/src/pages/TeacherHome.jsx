// src/pages/TeacherHome.jsx  (או הנתיב אצלך)
import React, { useEffect, useState } from 'react';
import axios from 'axios';
import '../styles/TeacherHome.css';
import { notify } from '../utils/alerts';

function TeacherHome() {
  const [availability, setAvailability] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [payments, setPayments] = useState([]);

  const [loadingAvail, setLoadingAvail] = useState(false);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [loadingPays, setLoadingPays] = useState(false);

  // עזרי תצוגה
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('he-IL') : '');
  const fmtTime = (t) => (t ? String(t).slice(0, 5) : '');

  // שליפת אילוצים
  const fetchAvailability = async () => {
    try {
      setLoadingAvail(true);
      const res = await axios.get('http://localhost:3001/api/availability');
      setAvailability(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('שגיאה בשליפת אילוצים', err);
      notify.error('שגיאה בשליפת אילוצים');
    } finally {
      setLoadingAvail(false);
    }
  };

  // שליפת שיעורים
  const fetchLessons = async () => {
    try {
      setLoadingLessons(true);
      const res = await axios.get('http://localhost:3001/api/lessons');
      setLessons(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('שגיאה בשליפת שיעורים', err);
      notify.error('שגיאה בשליפת שיעורים');
    } finally {
      setLoadingLessons(false);
    }
  };

  // היסטוריית תשלומים
  const fetchPayments = async () => {
    try {
      setLoadingPays(true);
      const res = await axios.get('http://localhost:3001/api/payments');
      setPayments(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      console.error('שגיאה בשליפת תשלומים', e);
      notify.error('שגיאה בשליפת תשלומים');
    } finally {
      setLoadingPays(false);
    }
  };

  useEffect(() => {
    fetchAvailability();
    fetchLessons();
    fetchPayments();
  }, []);

  // ✅ פתיחת סלוט מחדש אחרי ביטול
  const reopenSlot = async (lesson) => {
    const ok = await notify.confirm(
      'לפתוח את השעה מחדש?',
      `${new Date(lesson.date).toLocaleDateString('he-IL')} • ${String(lesson.start_time).slice(0,5)}–${String(lesson.end_time).slice(0,5)}`
    );
    if (!ok) return;

    try {
      const res = await axios.post('http://localhost:3001/api/availability/open-slot', {
        date: String(lesson.date).slice(0,10),
        start_time: String(lesson.start_time).slice(0,5),
        end_time: String(lesson.end_time || '').slice(0,5) || undefined,
      });
      if (res.data?.ok) {
        notify.toast('הסלוט נפתח', 'success');
        await Promise.all([fetchAvailability(), fetchLessons()]);
      } else {
        notify.error('לא ניתן לפתוח את הסלוט');
      }
    } catch (e) {
      console.error(e);
      notify.error('שגיאה בפתיחת הסלוט');
    }
  };

  return (
    <div className="teacher-home">
      <h2>דף ראשי - מורה</h2>

      {/* חלק האילוצים */}
      <div className="teacher-section">
        <div className="section-header">
          <h3>האילוצים שלי</h3>
          <button onClick={fetchAvailability} disabled={loadingAvail}>
            {loadingAvail ? 'טוען…' : 'רענן'}
          </button>
        </div>

        <table className="teacher-table">
          <thead>
            <tr>
              <th>תאריך</th>
              <th>שעת התחלה</th>
              <th>שעת סיום</th>
              <th>תיאור</th>
              <th>מקור</th>
            </tr>
          </thead>
          <tbody>
            {availability.length === 0 ? (
              <tr>
                <td colSpan="5" style={{ textAlign: 'center' }}>
                  {loadingAvail ? 'טוען…' : 'אין אילוצים'}
                </td>
              </tr>
            ) : (
              availability.map((a, idx) => (
                <tr key={idx}>
                  <td>{fmtDate(a.date)}</td>
                  <td>{fmtTime(a.start_time)}</td>
                  <td>{fmtTime(a.end_time)}</td>
                  <td>{a.description || '-'}</td>
                  <td>{a.source || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* חלק השיעורים */}
      <div className="teacher-section">
        <div className="section-header">
          <h3>השיעורים שלי</h3>
          <button onClick={fetchLessons} disabled={loadingLessons}>
            {loadingLessons ? 'טוען…' : 'רענן'}
          </button>
        </div>

        <table className="teacher-table">
          <thead>
            <tr>
              <th>תאריך</th>
              <th>שעת התחלה</th>
              <th>שעת סיום</th>
              <th>תלמיד</th>
              <th>סטטוס</th>
              <th>פעולה</th>
            </tr>
          </thead>
          <tbody>
            {lessons.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center' }}>
                  {loadingLessons ? 'טוען…' : 'אין שיעורים'}
                </td>
              </tr>
            ) : (
              lessons.map((l) => {
                const cancelled = String(l.status || '').startsWith('cancelled');
                return (
                  <tr key={l.id}>
                    <td>{fmtDate(l.date)}</td>
                    <td>{fmtTime(l.start_time)}</td>
                    <td>{fmtTime(l.end_time)}</td>
                    <td>{l.student_name || l.user_name || l.user_id}</td>
                    <td>{l.status || 'scheduled'}</td>
                    <td>
                      {cancelled ? (
                        <button className="btn-open-slot" onClick={() => reopenSlot(l)}>
                          פתח שעה
                        </button>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* היסטוריית תשלומים */}
      <div className="teacher-section">
        <div className="section-header">
          <h3>היסטוריית תשלומים</h3>
          <button onClick={fetchPayments} disabled={loadingPays}>
            {loadingPays ? 'טוען…' : 'רענן'}
          </button>
        </div>

        <table className="teacher-table">
          <thead>
            <tr>
              <th>#</th>
              <th>תאריך שיעור</th>
              <th>שעה</th>
              <th>תלמיד</th>
              <th>סכום</th>
              <th>סטטוס</th>
              <th>ספק</th>
              <th>מס' עסקה</th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center' }}>
                  {loadingPays ? 'טוען…' : 'אין תשלומים'}
                </td>
              </tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td>{p.date ? new Date(p.date).toLocaleDateString('he-IL') : ''}</td>
                  <td>{fmtTime(p.start_time)}</td>
                  <td>{p.student_name || p.user_id}</td>
                  <td>{(Number(p.amount_minor || 0) / 100).toFixed(2)} ₪</td>
                  <td>{p.status}</td>
                  <td>{p.provider?.toUpperCase?.() || 'PAYPAL'}</td>
                  <td>{p.provider_payment_id || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default TeacherHome;
