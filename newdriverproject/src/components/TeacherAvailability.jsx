import React, { useState, useEffect } from 'react';
import '../styles/TeacherAvailability.css';
import TeacherSideMenu from './TeacherSideMenu';

const HOURS_BASE = Array.from({ length: 13 }, (_, i) =>
  String(8 + i).padStart(2, '0') + ':00'
);

function TeacherAvailability() {
  const [selectedDate, setSelectedDate] = useState('');
  const [freeHours, setFreeHours] = useState([]);
  const [bookedHours, setBookedHours] = useState([]);
  const [lessons, setLessons] = useState([]);

  const [todayLessons, setTodayLessons] = useState([]);
  const [tomorrowLessons, setTomorrowLessons] = useState([]);

  // היסטוריית שיעורים למורה
  const [teacherHistory, setTeacherHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // חיפוש / טווח תאריכים להיסטוריה
  const [searchName, setSearchName] = useState('');
  const [histFrom, setHistFrom] = useState('');
  const [histTo, setHistTo] = useState('');

  // סיכום לפי טווח תאריכים
  const [sumFrom, setSumFrom] = useState('');
  const [sumTo, setSumTo] = useState('');
  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [showBlocked, setShowBlocked] = useState(false);

  const [message, setMessage] = useState('');

  /* ===== helpers ===== */
  const iso = (d) => d.toISOString().split('T')[0];
  const todayISO = iso(new Date());
  const isToday = (dateStr) => dateStr === todayISO;
  const fmtHe = (dateStr) => (dateStr ? new Date(dateStr).toLocaleDateString('he-IL') : '');
  const fmtTime = (t) => (t ? String(t).slice(0, 5) : '');

  const dtFrom = (dateInput, timeStr) => {
    const d = new Date(dateInput);
    const [hh = 0, mm = 0] = String(timeStr || '00:00').slice(0, 5).split(':').map((n) => parseInt(n, 10));
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, 0);
  };
  const isPastSlot = (dateStr, timeStr) => isToday(dateStr) && dtFrom(dateStr, timeStr) <= new Date();

  const hebLessonStatus = (s) => {
    switch (String(s || '').toLowerCase()) {
      case 'completed': return 'נלמד';
      case 'cancelled_by_student': return 'בוטל ע״י תלמיד';
      case 'cancelled_by_teacher': return 'בוטל ע״י מורה';
      case 'scheduled': return 'נקבע';
      default: return s || '-';
    }
  };
  const hebPayStatus = (s) => (String(s).toLowerCase() === 'paid' ? 'שולם' : 'לא שולם');

  // הצגה נחמדה ומוגנת
  const money = (n) => `${Number(n || 0).toFixed(2)} ₪`;
  const pct = (n) => `${(Number(n || 0) * 100).toFixed(0)}%`;

  const closedHours = HOURS_BASE.filter((hh) => !freeHours.includes(hh) && !bookedHours.includes(hh));

  const isWeekend = (dateString) => {
    const day = new Date(dateString).getDay();
    return day === 5 || day === 6;
  };

  // היום + מחר — מסננים מהיום כל שיעור שכבר התחיל
  const loadFixedSummaries = async () => {
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    const todayISOstr = iso(today);
    const tomorrowISOstr = iso(tomorrow);

    try {
      const r1 = await fetch(`http://localhost:3001/api/lessons/by-date/${todayISOstr}`);
      const raw = r1.ok ? await r1.json() : [];
      const now = new Date();
      const upcomingToday = (Array.isArray(raw) ? raw : [])
        .filter((l) => dtFrom(l.date, l.start_time) > now)
        .sort((a, b) => dtFrom(a.date, a.start_time) - dtFrom(b.date, b.start_time));
      setTodayLessons(upcomingToday);
    } catch { setTodayLessons([]); }

    try {
      const r2 = await fetch(`http://localhost:3001/api/lessons/by-date/${tomorrowISOstr}`);
      const raw2 = r2.ok ? await r2.json() : [];
      const sortedTomorrow = (Array.isArray(raw2) ? raw2 : [])
        .sort((a, b) => dtFrom(a.date, a.start_time) - dtFrom(b.date, b.start_time));
      setTomorrowLessons(sortedTomorrow);
    } catch { setTomorrowLessons([]); }
  };

  // היסטוריה (Lazy)
  const loadTeacherHistory = async () => {
    try {
      setLoadingHistory(true);
      const r = await fetch('http://localhost:3001/api/lessons/history/teacher');
      const data = r.ok ? await r.json() : [];
      setTeacherHistory(Array.isArray(data) ? data : []);
    } catch { setTeacherHistory([]); }
    finally { setLoadingHistory(false); }
  };

  // סיכום טווח תאריכים
  const calcSummary = async () => {
    if (!sumFrom || !sumTo) return;
    try {
      setLoadingSummary(true);
      const url = new URL('http://localhost:3001/api/lessons/summary/teacher');
      url.searchParams.set('from', sumFrom);
      url.searchParams.set('to', sumTo);
      const r = await fetch(url.toString());
      const data = await r.json();
      if (r.ok && data?.ok) setSummary(data);
      else setSummary(null);
    } catch { setSummary(null); }
    finally { setLoadingSummary(false); }
  };

  const loadDayData = async (date) => {
    setMessage('');
    if (!date) return;

    try {
      const resFree = await fetch(`http://localhost:3001/api/availability/by-date/${date}`);
      const freeData = resFree.ok ? await resFree.json() : [];
      setFreeHours(Array.isArray(freeData) ? freeData.map((i) => (i.start_time || '').slice(0, 5)) : []);
    } catch {}

    try {
      const resBooked = await fetch(`http://localhost:3001/api/lessons/by-date/${date}`);
      const bookedData = resBooked.ok ? await resBooked.json() : [];
      setBookedHours(Array.isArray(bookedData) ? bookedData.map((i) => (i.start_time || '').slice(0, 5)) : []);
      setLessons(Array.isArray(bookedData) ? bookedData : []);
    } catch {}
  };

  useEffect(() => { loadFixedSummaries(); }, []);
  useEffect(() => {
    const id = setInterval(() => loadFixedSummaries(), 60_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { if (selectedDate) loadDayData(selectedDate); }, [selectedDate]);

  const toggleHour = async (hour) => {
    if (!selectedDate) return;
    if (bookedHours.includes(hour)) { setMessage('אי אפשר לשנות שעה שכבר יש עליה שיעור'); return; }
    const isClosed = closedHours.includes(hour);
    try {
      if (isClosed) {
        const res = await fetch('http://localhost:3001/api/blocks', {
          method: 'DELETE', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date: selectedDate, start_time: hour }),
        });
        const txt = await res.text();
        setMessage(res.ok ? (txt || 'השעה נפתחה') : `שגיאה: ${txt}`);
      } else {
        const res = await fetch('http://localhost:3001/api/blocks', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date: selectedDate, start_time: hour }),
        });
        const txt = await res.text();
        setMessage(res.ok ? (txt || 'השעה נסגרה') : `שגיאה: ${txt}`);
      }
      await loadDayData(selectedDate);
    } catch { setMessage('שגיאה בשינוי שעה'); }
  };

  const closeAll = async () => {
    if (!selectedDate) return;
    try {
      const res = await fetch('http://localhost:3001/api/blocks/close-day', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: selectedDate }),
      });
      const txt = await res.text();
      setMessage(res.ok ? (txt || 'היום נסגר כולו') : `שגיאה: ${txt}`);
      await loadDayData(selectedDate);
    } catch { setMessage('שגיאה בסגירת יום'); }
  };

  const openAll = async () => {
    if (!selectedDate) return;
    try {
      const res = await fetch('http://localhost:3001/api/blocks/open-day', {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: selectedDate }),
      });
      const txt = await res.text();
      setMessage(res.ok ? (txt || 'כל החסימות נמחקו') : `שגיאה: ${txt}`);
      await loadDayData(selectedDate);
    } catch { setMessage('שגיאה בפתיחת יום'); }
  };

  const cancelLesson = async (lessonId) => {
    try {
      const res = await fetch(`http://localhost:3001/api/lessons/${lessonId}`, { method: 'DELETE' });
      const txt = await res.text();
      setMessage(res.ok ? (txt || 'השיעור בוטל') : `שגיאה: ${txt}`);
      await loadDayData(selectedDate);
      await loadFixedSummaries();
      if (showHistory) await loadTeacherHistory();
    } catch { setMessage('שגיאה בביטול שיעור'); }
  };

  const onToggleHistory = async () => {
    const next = !showHistory;
    setShowHistory(next);
    if (next && teacherHistory.length === 0) await loadTeacherHistory();
  };

  const tomorrowD = new Date(); tomorrowD.setDate(new Date().getDate() + 1);
  const tomorrowISO = iso(tomorrowD);

  // סינון היסטוריה
  const filteredHistory = teacherHistory.filter((row) => {
    const name = (row.student_name || String(row.user_id) || '').toString();
    const matchesName = !searchName || name.includes(searchName);
    const dStr = row.date ? String(row.date).slice(0, 10) : '';
    const after = !histFrom || dStr >= histFrom;
    const before = !histTo || dStr <= histTo;
    return matchesName && after && before;
  });

  // שעות להצגה בגריד – אם היום, אל תציג שעות שכבר עברו
  const renderHours = selectedDate ? HOURS_BASE.filter((h) => !isPastSlot(selectedDate, h)) : HOURS_BASE;

  // שיעורים להצגה בטבלת “השיעורים ל־{תאריך}”
  const visibleLessons = !selectedDate
    ? []
    : isToday(selectedDate)
      ? lessons.filter((l) => dtFrom(l.date, l.start_time) > new Date())
      : lessons;

  // חישובי סטטיסטיקה בטוחים
  const paid = Number((summary?.revenue_by_lesson ?? summary?.revenue) ?? 0);
  const lessonPrice = Number(summary?.lesson_price ?? 0);
  const potential = Number(
    summary?.potential ??
    (lessonPrice > 0 ? lessonPrice * Number(summary?.learned_count ?? 0) : 0)
  );
  const gap = Number(summary?.gap ?? (potential > 0 ? Math.max(potential - paid, 0) : 0));
  const collectionRate = Number(summary?.collection_rate ?? (potential > 0 ? paid / potential : 0));

  return (
    <div className="teacher-availability-page" dir="rtl">
      <div className="availability-content">
        <h2>דף ראשי למורה – אילוצים ושיעורים</h2>

        {/* === בלוק 1: קביעת אילוצים + היום/מחר === */}
        <section className="ta-block">
          <h3 className="block-title">קביעת אילוצים</h3>
          <div className="date-row">
            <label>בחר תאריך: </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              min={todayISO}
            />
          </div>

          {selectedDate && isWeekend(selectedDate) && (
            <p className="ta-error">לא ניתן לבחור שישי או שבת</p>
          )}

          {selectedDate && !isWeekend(selectedDate) && (
            <>
              <h3>ניהול שעות ל־{fmtHe(selectedDate)}</h3>

              <div className="day-actions">
                <button onClick={openAll}>פתח יום שלם</button>
                <button onClick={closeAll}>סגור יום שלם</button>
              </div>

              <div className="hours-grid">
                {renderHours.map((hour) => {
                  const isBooked = bookedHours.includes(hour);
                  const isClosed = closedHours.includes(hour);

                  let cls = 'hour-pill';
                  if (isBooked) cls += ' booked';
                  else if (isClosed) cls += ' unavailable';
                  else cls += ' available';

                  return (
                    <button
                      key={hour}
                      onClick={() => !isBooked && toggleHour(hour)}
                      className={cls}
                      disabled={isBooked}
                      title={isBooked ? 'שעה עם שיעור שנקבע' : (isClosed ? 'סגור' : 'פתוח')}
                      aria-pressed={isClosed}
                    >
                      {hour}
                    </button>
                  );
                })}
                {renderHours.length === 0 && (
                  <p style={{marginTop:8}}>אין שעות זמינות נוספות להיום.</p>
                )}
              </div>

              <h3 style={{ marginTop: 24 }}>השיעורים ל־{fmtHe(selectedDate)}</h3>
              <div className="lessons-section">
                <table className="lesson-table">
                  <thead>
                    <tr>
                      <th>שעה</th>
                      <th>כתובת</th>
                      <th>שעת סיום</th>
                      <th>תלמיד</th>
                      <th>פעולות</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleLessons.length === 0 ? (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center' }}>אין שיעורים ליום זה</td>
                      </tr>
                    ) : (
                      visibleLessons.map((l) => (
                        <tr key={l.id}>
                          <td className="time-cell">{fmtTime(l.start_time)}</td>
                          <td>{l.student_address || '-'}</td>
                          <td className="time-cell">{fmtTime(l.end_time)}</td>
                          <td>{l.student_name || l.user_id}</td>
                          <td><button onClick={() => cancelLesson(l.id)}>בטל</button></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {message && <p className="message-success" style={{ marginTop: 16 }}>{message}</p>}

          {/* היום */}
          <h3 className="block-title" style={{marginTop:24}}>השיעורים של היום · {fmtHe(todayISO)}</h3>
          <div className="lessons-section">
            <table className="lesson-table">
              <thead>
                <tr>
                  <th>שעה</th>
                  <th>כתובת</th>
                  <th>שעת סיום</th>
                  <th>תלמיד</th>
                  <th>פעולות</th>
                </tr>
              </thead>
              <tbody>
                {todayLessons.length === 0 ? (
                  <tr><td colSpan="5" style={{textAlign:'center'}}>אין שיעורים היום</td></tr>
                ) : (
                  todayLessons.map((l) => (
                    <tr key={`today-${l.id}`}>
                      <td className="time-cell">{fmtTime(l.start_time)}</td>
                      <td>{l.student_address || '-'}</td>
                      <td className="time-cell">{fmtTime(l.end_time)}</td>
                      <td>{l.student_name || l.user_id}</td>
                      <td><button onClick={() => cancelLesson(l.id)}>בטל</button></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* מחר */}
          <h3 className="block-title" style={{marginTop:16}}>השיעורים של מחר · {fmtHe(tomorrowISO)}</h3>
          <div className="lessons-section">
            <table className="lesson-table">
              <thead>
                <tr>
                  <th>שעה</th>
                  <th>כתובת</th>
                  <th>שעת סיום</th>
                  <th>תלמיד</th>
                  <th>פעולות</th>
                </tr>
              </thead>
              <tbody>
                {tomorrowLessons.length === 0 ? (
                  <tr><td colSpan="5" style={{textAlign:'center'}}>אין שיעורים מחר</td></tr>
                ) : (
                  tomorrowLessons.map((l) => (
                    <tr key={`tomorrow-${l.id}`}>
                      <td className="time-cell">{fmtTime(l.start_time)}</td>
                      <td>{l.student_address || '-'}</td>
                      <td className="time-cell">{fmtTime(l.end_time)}</td>
                      <td>{l.student_name || l.user_id}</td>
                      <td><button onClick={() => cancelLesson(l.id)}>בטל</button></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* === בלוק 2: היסטוריית שיעורים === */}
        <section className="ta-block">
          <div className="block-head">
            <h3 className="block-title">היסטוריית שיעורים</h3>
            <button className="btn-refresh" onClick={onToggleHistory}>
              {showHistory ? 'הסתר היסטוריית שיעורים' : 'הצג היסטוריית שיעורים'}
            </button>
          </div>

          {showHistory && (
            <div className="lessons-section">
              <div className="history-filters">
                <input
                  type="text"
                  placeholder="חפש לפי שם תלמיד…"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  className="history-search-input"
                />
                <div className="date-range">
                  <label>מתאריך</label>
                  <input type="date" value={histFrom} onChange={(e) => setHistFrom(e.target.value)} />
                  <label>עד תאריך</label>
                  <input type="date" value={histTo} onChange={(e) => setHistTo(e.target.value)} />
                </div>
                <button onClick={loadTeacherHistory} disabled={loadingHistory} className="btn-refresh">
                  {loadingHistory ? 'טוען…' : 'רענן'}
                </button>
              </div>

              <table className="lesson-table">
                <thead>
                  <tr>
                    <th>תאריך</th>
                    <th>שעה</th>
                    <th>תלמיד</th>
                    <th>סטטוס שיעור</th>
                    <th>תשלום</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center' }}>
                        {loadingHistory ? 'טוען…' : 'אין רשומות מתאימות'}
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.map((row) => (
                      <tr key={row.id}>
                        <td>{fmtHe(row.date)}</td>
                        <td className="time-cell">{fmtTime(row.start_time)}–{fmtTime(row.end_time)}</td>
                        <td>{row.student_name || row.user_id}</td>
                        <td>{hebLessonStatus(row.lesson_status)}</td>
                        <td>{hebPayStatus(row.payment_status)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* === בלוק 3: סטטיסטיקה === */}
        <section className="ta-block">
          <h3 className="block-title">סטטיסטיקה</h3>

          <div className="ta-summary">
            <div className="ta-summary-row">
              <div className="ta-summary-field">
                <label>מתאריך</label>
                <input type="date" value={sumFrom} onChange={(e) => setSumFrom(e.target.value)} />
              </div>
              <div className="ta-summary-field">
                <label>עד תאריך</label>
                <input type="date" value={sumTo} onChange={(e) => setSumTo(e.target.value)} />
              </div>
              <button className="ta-summary-btn" onClick={calcSummary} disabled={!sumFrom || !sumTo || loadingSummary}>
                {loadingSummary ? 'מחשב…' : 'חשב'}
              </button>
            </div>

            {!summary && (
              <p style={{marginTop:10, color:'#64748b'}}></p>
            )}

            {summary && (
              <>
                {/* גובה מול פוטנציאל */}
                <div className="ta-kpis k4">
                  <div className="kpi-box">
                    <span>פוטנציאל</span>
                    <b>{money(potential)}</b>
                  </div>
                  <div className="kpi-box">
                    <span>שולם בפועל (לפי שיעור)</span>
                    <b>{money(paid)}</b>
                  </div>
                  <div className="kpi-box">
                    <span>פער / חוב</span>
                    <b>{money(gap)}</b>
                  </div>
                  <div className="kpi-box">
                    <span>שיעור גבייה</span>
                    <b>{pct(collectionRate)}</b>
                  </div>
                </div>

                {/* נלמדו */}
                <div className="ta-kpis k2">
                  <div className="kpi-box">
                    <span>שיעורים שנלמדו</span>
                    <b>{Number(summary?.learned_count || 0)}</b>
                  </div>
                </div>

                {/* סטטוס תלמידים (אם קיים ב־API שלך) */}
                {summary?.students && (
                  <>
                    <div className="students-stats">
                      <button className="pill pill-link" onClick={() => setShowBlocked((s) => !s)}>
                        חסומים (≥2): {Number(summary?.students?.blocked_count ?? 0)}
                      </button>
                    </div>

                    {showBlocked && (summary?.students?.blocked_students?.length > 0) && (
                      <ul className="blocked-list">
                        {summary.students.blocked_students.map((s) => (
                          <li key={s.user_id}>
                            <b>{s.name || s.user_id}</b>
                            <span> · חובות: {s.unpaid_count}</span>
                            {s.email ? <span> · {s.email}</span> : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      <aside className="ta-sidemenu">
        <TeacherSideMenu />
      </aside>
    </div>
  );
}

export default TeacherAvailability;
