import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import '../styles/SideMenu.css';

function TeacherSideMenu() {
  const navigate = useNavigate();
  const location = useLocation();

  const [unread, setUnread] = useState(0);
  const [loadingUnread, setLoadingUnread] = useState(false);

  const TEACHER_FEEDBACK_PATH = '/teacher-feedback';

  const fetchUnread = async () => {
    try {
      setLoadingUnread(true);
      const res = await fetch('http://localhost:3001/api/feedback/unread-count');
      if (!res.ok) throw new Error('bad status');
      const data = await res.json();
      setUnread(Number(data?.unread || 0));
    } catch {
      /* no-op */
    } finally {
      setLoadingUnread(false);
    }
  };

  useEffect(() => {
    fetchUnread();
    const iv = setInterval(fetchUnread, 30000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (location.pathname === TEACHER_FEEDBACK_PATH) {
      setUnread(0);
      localStorage.setItem('feedbackLastReadAt', String(Date.now()));
    }
    fetchUnread();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
  };

  /* === עיצוב inline === */
  const BADGE_COLOR = '#3b82f6'; // כחול
  const LINK_LEFT_PADDING = 15;   // ריווח משמאל לטקסט
  const BADGE_LEFT = -28;         // כמה הבדג' יבלוט שמאלה (px)
  const BADGE_TOP = -6;

  const linkBaseStyle = {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    paddingLeft: LINK_LEFT_PADDING, // ריווח לבועה משמאל
    paddingRight: 0
  };

  const badgeStyle = {
    position: 'absolute',
    top: BADGE_TOP,
    left: BADGE_LEFT,            // הוזז עוד שמאלה
    minWidth: 22,
    height: 22,
    padding: '0 6px',
    borderRadius: 9999,
    background: BADGE_COLOR,
    color: '#fff',
    fontSize: 12,
    fontWeight: 800,
    lineHeight: '22px',
    textAlign: 'center',
    boxShadow: '0 0 0 2px #fff, 0 4px 10px rgba(59,130,246,.35)',
    border: '1px solid rgba(255,255,255,.25)',
    userSelect: 'none',
    pointerEvents: 'none',
    letterSpacing: '.2px',
    zIndex: 1
  };

  return (
    <div className="side-menu" style={{ minWidth: '150px' }}>
      <Link to={TEACHER_FEEDBACK_PATH} className="menu-item-with-badge" style={linkBaseStyle}>
        <span className="menu-text">הודעות מהתלמיד</span>
        {(unread > 0 && !loadingUnread) && (
          <span
            aria-label={`יש ${unread} הודעות חדשות`}
            title={`${unread} הודעות חדשות`}
            style={badgeStyle}
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Link>

      <Link to="/teacher-availability">אילוצים</Link>
      <Link to="/teacher-invoices">חשבוניות</Link>
      <Link to="/teacher-users">ניהול משתמשים</Link> {/* ← חדש */}

      <button className="logout-button" onClick={handleLogout}>התנתקות</button>
    </div>
  );
}

export default TeacherSideMenu;
