import React, { useEffect, useState } from 'react';
import TeacherSideMenu from '../components/TeacherSideMenu';
import '../styles/TeacherUsers.css';
import { notify } from '../utils/alerts';

function StatBox({ label, value }) {
  return (
    <div className="tu-stat-box">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function StatusPill({ active }) {
  return (
    <span className={`tu-status-pill ${active ? 'on' : 'off'}`}>
      {active ? 'פעיל' : 'לא פעיל'}
    </span>
  );
}

function StudentCard({ student, onChanged }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [active, setActive] = useState(!!student.active);

  useEffect(() => setActive(!!student.active), [student.active]);

  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        const r = await fetch(`http://localhost:3001/api/lessons/stats/${student.user_id}`);
        const data = await r.json();
        if (!ignore) setStats(data);
      } catch {
        /* ignore */
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => { ignore = true; };
  }, [student.user_id]);

  const toggleActive = async () => {
    const next = !active;
    const msg = next ? 'להפעיל מחדש את התלמיד?' : 'להשבית את התלמיד?';
    const ok = await notify.confirm(
      msg,
      next ? 'יוכל להתחבר ולקבוע שיעורים' : 'לא יוכל להתחבר או לקבוע שיעורים'
    );
    if (!ok) return;

    try {
      setSaving(true);
      const res = await fetch(`http://localhost:3001/api/users/${student.user_id}/active`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: next }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setActive(next);
        notify.toast(next ? 'התלמיד הופעל' : 'התלמיד הושבת', 'success');
        onChanged?.(student.user_id, next);
      } else {
        notify.error(data?.message || 'עדכון סטטוס נכשל');
      }
    } catch {
      notify.error('שגיאה בעדכון סטטוס');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="tu-student-card">
      <div className="tu-card-header">
        <div className="tu-card-title">
          <h4 className="tu-student-name">{student.name}</h4>
          <div className="tu-student-sub">
            {student.email} • {student.phone || ''}
          </div>
        </div>

        <div className="tu-actions">
          <StatusPill active={active} />
          <button className="tu-secondary" onClick={toggleActive} disabled={saving}>
            {saving ? 'מעדכן…' : active ? 'השבת' : 'הפעל'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="tu-loading">טוען סטטיסטיקה…</div>
      ) : stats ? (
        <div className="tu-stats-grid">
          <StatBox label="נלמדו בפועל" value={stats.learned_lessons} />
          <StatBox label="בוטלו ע״י תלמיד" value={stats.cancelled_by_student} />
          <StatBox label="בוטלו ע״י מורה" value={stats.cancelled_by_teacher} />
          <StatBox label="מתוכננים לעתיד" value={stats.future_lessons} />
          <StatBox label="נלמדו ושולמו" value={stats.learned_paid} />
          <StatBox label="נלמדו ולא שולמו" value={stats.learned_unpaid} />
          <StatBox label="סה״כ שעות לימוד" value={stats.total_hours} />
          <StatBox
            label="סה״כ כסף ששולם"
            value={`${Number(stats.total_paid || 0).toFixed(2)} ₪`}
          />
        </div>
      ) : (
        <div className="tu-error">לא נמצאו נתוני סטטיסטיקה</div>
      )}
    </div>
  );
}

export default function TeacherUsers() {
  const [query, setQuery] = useState('');
  const [typing, setTyping] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [includeInactive, setIncludeInactive] = useState(false);

  // debounce הקלדה
  useEffect(() => {
    const id = setTimeout(() => setQuery(typing), 300);
    return () => clearTimeout(id);
  }, [typing]);

  useEffect(() => {
    let ignore = false;
    (async () => {
      setLoading(true);
      try {
        const url = new URL('http://localhost:3001/api/users/search');
        if (query.trim()) url.searchParams.set('name', query.trim());
        if (includeInactive) url.searchParams.set('include_inactive', '1');
        const res = await fetch(url.toString());
        const data = await res.json();
        if (!ignore) setResults(Array.isArray(data) ? data : []);
      } catch {
        if (!ignore) setResults([]);
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => { ignore = true; };
  }, [query, includeInactive]);

  const onChanged = (userId, active) => {
    setResults((prev) =>
      prev.map((u) => (u.user_id === userId ? { ...u, active: active ? 1 : 0 } : u))
    );
  };

  return (
    <div className="teacher-users-page">
      <TeacherSideMenu />

      <div className="tu-content">
        <div className="tu-heading">
          <h2>ניהול משתמשים</h2>
          <p> </p>
        </div>

        <div className="tu-toolbar">
          <div className="tu-search">
            <label>חיפוש תלמיד לפי שם או אימייל</label>
            <input
              type="text"
              value={typing}
              onChange={(e) => setTyping(e.target.value)}
            />
          </div>

          <label className="tu-toggle">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
            />
            <span className="tu-toggle-slider" />
            <span className="tu-toggle-text">הצג גם לא פעילים</span>
          </label>
        </div>

        {loading ? (
          <div className="tu-loading big">מחפש…</div>
        ) : results.length === 0 ? (
          <div className="tu-empty">
            {query.trim() ? 'לא נמצאו תלמידים מתאימים' : 'הקלד שם תלמיד כדי להתחיל'}
          </div>
        ) : (
          <div className="tu-list">
            {results.map((stu) => (
              <StudentCard key={stu.user_id} student={stu} onChanged={onChanged} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
