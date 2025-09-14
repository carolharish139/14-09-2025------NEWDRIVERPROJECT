import React, { useEffect, useState } from 'react';
import SideMenu from './SideMenu';
import '../styles/UserProfile.css';
import { notify } from '../utils/alerts';

// === גרפים ===
import { Pie } from 'react-chartjs-2';
import { Chart, ArcElement, Tooltip, Legend } from 'chart.js';
Chart.register(ArcElement, Tooltip, Legend);

function UserProfile() {
  const [userData, setUserData] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // סטטיסטיקות
  const [stats, setStats] = useState(null);

  const userId = localStorage.getItem('userId');

  // שליפת פרטי משתמש
  useEffect(() => {
    (async () => {
      if (!userId) {
        setError('משתמש לא מחובר');
        notify.error('משתמש לא מחובר');
        return;
      }
      try {
        const res = await fetch(`http://localhost:3001/api/users/${userId}`);
        if (!res.ok) throw new Error('שגיאה בשליפת נתוני משתמש');
        const data = await res.json();
        setUserData(data);
        setFormData(data);
      } catch (e) {
        console.error(e);
        setError('שגיאה בטעינת פרטי המשתמש');
        notify.error('שגיאה בטעינת פרטי המשתמש');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // שליפת סטטיסטיקות
  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const res = await fetch(`http://localhost:3001/api/lessons/stats/${userId}`);
        if (!res.ok) throw new Error('שגיאה בשליפת סטטיסטיקה');
        const data = await res.json();
        setStats(data);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [userId]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const hasChanges = () => {
    if (!userData) return false;
    return JSON.stringify({
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      birth_date: formData.birth_date,
      address: formData.address,
    }) !== JSON.stringify({
      name: userData.name,
      email: userData.email,
      phone: userData.phone,
      birth_date: userData.birth_date,
      address: userData.address,
    });
  };

  const handleSave = async () => {
    try {
      setSubmitting(true);
      const res = await fetch(`http://localhost:3001/api/users/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (!res.ok) throw new Error(await res.text());
      await res.text();
      setUserData(formData);
      setIsEditing(false);
      notify.success('הפרטים נשמרו בהצלחה', 'שמירה הושלמה');
    } catch (e) {
      console.error(e);
      notify.error(e.message || 'שגיאה בעדכון הפרטים');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelEdit = async () => {
    if (hasChanges()) {
      const ok = await notify.confirm('לבטל שינויים?', 'כל השינויים שלא נשמרו יאבדו');
      if (!ok) return;
    }
    setFormData(userData || {});
    setIsEditing(false);
  };

  if (error) {
    return (
      <div className="user-profile">
        <SideMenu />
        <div className="profile-content"><p>{error}</p></div>
      </div>
    );
  }
  if (!userData) {
    return (
      <div className="user-profile">
        <SideMenu />
        <div className="profile-content"><p>טוען פרטים...</p></div>
      </div>
    );
  }

  const safeBirthValue =
    formData?.birth_date ? String(formData.birth_date).slice(0, 10) : '';

  // עוגת סטטוסים (נלמד/בוטל/עתידי)
  const statusPieData = stats ? {
    labels: ['נלמדו', 'בוטלו ע"י תלמיד', 'בוטלו ע"י מורה', 'עתידיים'],
    datasets: [
      {
        data: [
          stats.learned_lessons || 0,
          stats.cancelled_by_student || 0,
          stats.cancelled_by_teacher || 0,
          stats.future_lessons || 0,
        ],
        backgroundColor: ['#4caf50', '#ef4444', '#fb923c', '#3b82f6'],
      },
    ],
  } : null;

  // עוגת תשלומים (שולם / לא שולם) — לפי בקשתך הוספתי את "שיעורים שלא שולמו"
  const paymentsPieData = stats ? {
    labels: ['שולמו', 'לא שולמו'],
    datasets: [
      {
        data: [
          stats.learned_paid || 0,
          stats.learned_unpaid || 0,
        ],
        backgroundColor: ['#16a34a', '#dc2626'],
      },
    ],
  } : null;

  return (
    <div className="user-profile">
      <SideMenu />

      {/* פריסה דו-עמודתית: משמאל פרטי משתמש, מימין סטטיסטיקה */}
      <div className="profile-content">
        {/* LEFT: פרטי המשתמש */}
        <div className="user-info card">
          <h2>פרטי המשתמש</h2>

          {isEditing ? (
            <>
              <p>
                <strong>שם:</strong>{' '}
                <input
                  name="name"
                  value={formData.name || ''}
                  onChange={handleChange}
                  disabled={submitting}
                />
              </p>
              <p>
                <strong>אימייל:</strong>{' '}
                <input
                  name="email"
                  value={formData.email || ''}
                  onChange={handleChange}
                  disabled={submitting}
                  type="email"
                />
              </p>
              <p>
                <strong>טלפון:</strong>{' '}
                <input
                  name="phone"
                  value={formData.phone || ''}
                  onChange={handleChange}
                  disabled={submitting}
                  type="tel"
                />
              </p>
              <p>
                <strong>תאריך לידה:</strong>{' '}
                <input
                  name="birth_date"
                  type="date"
                  value={safeBirthValue}
                  onChange={handleChange}
                  disabled={submitting}
                  lang="he-IL"
                />
              </p>
              <p>
                <strong>כתובת:</strong>{' '}
                <input
                  name="address"
                  value={formData.address || ''}
                  onChange={handleChange}
                  disabled={submitting}
                />
              </p>

              <div className="btn-row">
                <button onClick={handleSave} disabled={submitting}>
                  {submitting ? 'שומר…' : 'שמור'}
                </button>
                <button className="secondary" onClick={handleCancelEdit} disabled={submitting}>
                  ביטול
                </button>
              </div>
            </>
          ) : (
            <>
              <p><strong>שם:</strong> {userData.name}</p>
              <p><strong>תעודת זהות:</strong> {userData.user_id}</p>
              <p><strong>טלפון:</strong> {userData.phone}</p>
              <p><strong>אימייל:</strong> {userData.email}</p>
              <p>
                <strong>תאריך לידה:</strong>{' '}
                {userData.birth_date
                  ? new Date(userData.birth_date).toLocaleDateString('he-IL')
                  : ''}
              </p>
              <p><strong>כתובת:</strong> {userData.address}</p>
              <p><strong>תפקיד:</strong> {userData.role === 'admin' ? 'מורה (מנהל)' : 'תלמיד'}</p>

              <button className="edit-button" onClick={() => setIsEditing(true)}>
                ערוך פרטים
              </button>
            </>
          )}
        </div>

        {/* RIGHT: סטטיסטיקה + גרפים */}
        {stats && (
          <div className="stats-panel card">
            <h3>📊 סטטיסטיקה</h3>

            <div className="stats-grid">
              <div className="stat-box"><span>שיעורים שנלמדו:</span><b>{stats.learned_lessons}</b></div>
              <div className="stat-box"><span>בוטלו ע"י תלמיד:</span><b>{stats.cancelled_by_student}</b></div>
              <div className="stat-box"><span>בוטלו ע"י מורה:</span><b>{stats.cancelled_by_teacher}</b></div>
              <div className="stat-box"><span>מתוכננים:</span><b>{stats.future_lessons}</b></div>
              <div className="stat-box"><span>נלמדו ושולמו:</span><b>{stats.learned_paid}</b></div>
              <div className="stat-box"><span>נלמדו ולא שולמו:</span><b>{stats.learned_unpaid}</b></div>
              <div className="stat-box"><span>סה"כ שעות לימוד:</span><b>{stats.total_hours}</b></div>
              <div className="stat-box"><span>סה"כ שולם:</span><b>{Number(stats.total_paid || 0).toFixed(2)} ₪</b></div>
            </div>

            <div className="charts-grid">
              <div className="chart-wrap">
                <h4>התפלגות סטטוסים</h4>
                {statusPieData && (
                  <Pie data={statusPieData} options={{ plugins: { legend: { position: 'bottom' }}}} />
                )}
              </div>

              <div className="chart-wrap">
                <h4>תשלומים</h4>
                {paymentsPieData && (
                  <Pie data={paymentsPieData} options={{ plugins: { legend: { position: 'bottom' }}}} />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default UserProfile;
