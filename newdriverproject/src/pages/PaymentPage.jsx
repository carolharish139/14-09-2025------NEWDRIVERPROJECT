// src/pages/PaymentPage.jsx
import React, { useMemo, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import SideMenu from '../components/SideMenu';
import PaypalButton from '../components/PaypalButton';
import { notify } from '../utils/alerts';
import '../styles/PaymentPage.css';


const PaymentPage = () => {
  const [params] = useSearchParams();
  const lessonId = Number(params.get('lesson_id')); // חובה להגיע מכפתור התשלום
  const [me, setMe] = useState(null);

  const userId = Number(localStorage.getItem('userId') || 0);
  const lessonPrice =  Number(process.env.REACT_APP_LESSON_PRICE || 100); // תצוגה בלבד – המחיר האמיתי בשרת
  const total = useMemo(() => lessonPrice, [lessonPrice]);

  useEffect(() => {
    if (!userId) return;
    fetch(`http://localhost:3001/api/users/${userId}`)
      .then((r) => r.json())
      .then((u) => setMe(u))
      .catch(()=>{});
  }, [userId]);

  if (!lessonId) {
    return (
      <div className="payment-page">
        <SideMenu />
        <div className="payment-container">
          <h2>שגיאה</h2>
          <p>אין מזהה שיעור בכתובת (lesson_id).</p>
        </div>
      </div>
    );
  }

  const handleApprove = async (details) => {
    try {
      await fetch('http://localhost:3001/api/payments/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lesson_id: lessonId,
          user_id: userId,
          paypal_order_id: details?.id || details?.orderID || null,
          student_email: me?.email,
          student_name: me?.name,
        })
      });
      notify.toast('התשלום נרשם והקבלה נשלחה במייל', 'success');
    } catch (e) {
      notify.error('שגיאה ברישום התשלום');
    }
  };

  return (
    <div className="payment-page">
      <SideMenu />
      <div className="payment-container">
        <h2>💳 תשלום עבור שיעור </h2>
        
        <p>מחיר לשיעור: {lessonPrice} ₪</p>
        <p><strong>סכום לתשלום: {total} ₪</strong></p>

        <div className="paypal-container" style={{ maxWidth: 380 }}>
          <PaypalButton amount={total} onSuccess={handleApprove} />
        </div>
      </div>
    </div>
  );
};

export default PaymentPage;
