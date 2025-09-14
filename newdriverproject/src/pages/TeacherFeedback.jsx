import React, { useEffect, useState } from 'react';
import TeacherSideMenu from '../components/TeacherSideMenu';
import '../styles/TeacherFeedback.css';

const TeacherFeedback = () => {
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchFeedbacks = async () => {
    try {
      setLoading(true);
      const res = await fetch('http://localhost:3001/api/feedback');
      const data = res.ok ? await res.json() : [];
      setFeedbacks(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('שגיאה בשליפת משובים', err);
      setFeedbacks([]);
    } finally {
      setLoading(false);
    }
  };

  // מסמן הכל כנקרא ואז טוען
  const markAllRead = async () => {
    try {
      await fetch('http://localhost:3001/api/feedback/mark-read', { method: 'POST' });
    } catch {}
  };

  useEffect(() => {
    (async () => {
      await markAllRead();   // מאפס את המונה בבאקאנד
      await fetchFeedbacks(); // ואז טוען להצגה
    })();
  }, []);

  // אופציונלי: מחיקת הודעה (כמו שהיה)
  const handleDelete = async (id) => {
    try {
      const res = await fetch(`http://localhost:3001/api/feedback/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setFeedbacks(prev => prev.filter(fb => fb.id !== id));
      }
    } catch (err) {
      console.error('שגיאה במחיקת משוב', err);
    }
  };

  return (
    <div className="teacher-feedback-page">
      <TeacherSideMenu />
      <div className="teacher-feedback-container">
        <h2 className="title">📋 משובים שהתקבלו</h2>
        {loading ? (
          <p className="no-feedback">טוען…</p>
        ) : feedbacks.length === 0 ? (
          <p className="no-feedback">אין משובים להצגה</p>
        ) : (
          feedbacks.map((fb) => (
            <div key={fb.id} className="feedback-card">
              <div className="feedback-header">
                <span className="feedback-name">🧑‍🎓 {fb.name}</span>
                <span className="feedback-date">📅 {new Date(fb.created_at).toLocaleString('he-IL')}</span>
              </div>
              <p className="feedback-message">{fb.message}</p>
              <div style={{display:'flex', gap:8, justifyContent:'flex-end'}}>
                {/* אם תרצה גם "סמן כנקראה" פר־פריט במקום הכללי: 
                    הפעל endpoint של PATCH /api/feedback/:id/read */}
                <button className="mark-button" onClick={() => handleDelete(fb.id)}>מחק</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default TeacherFeedback;
