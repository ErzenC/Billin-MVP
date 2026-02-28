import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const STATUS_COLORS = { unpaid: '#f59e0b', paid: '#10b981', overdue: '#ef4444' };

export default function DashboardPage() {
  const { user } = useAuth();
  const [snapshot, setSnapshot] = useState(null);
  const [upcomingBills, setUpcomingBills] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    Promise.all([
      api.get(`/finance/snapshot?month=${month}`),
      api.get('/bills?sort=due_date_asc&status=unpaid&limit=5'),
      api.get('/bills?sort=due_date_asc&status=overdue&limit=5'),
    ])
      .then(([snap, unpaid, overdue]) => {
        setSnapshot(snap);
        const combined = [...(overdue.data || []), ...(unpaid.data || [])].slice(0, 5);
        setUpcomingBills(combined);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="page-loading">Loading dashboard...</div>;

  const s = snapshot || {};

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <h2>Dashboard</h2>
        <span className="month-label">{s.month || 'Current Month'}</span>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Monthly Income</div>
          <div className="stat-value income">{formatCurrency(s.total_income)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Bills</div>
          <div className="stat-value">{formatCurrency(s.total_bills_due)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Paid</div>
          <div className="stat-value paid">{formatCurrency(s.total_paid)}</div>
        </div>
        <div className="stat-card alert-card">
          <div className="stat-label">Overdue</div>
          <div className="stat-value overdue">{formatCurrency(s.total_overdue)}</div>
          {s.overdue_count > 0 && <div className="stat-badge">{s.overdue_count} bill(s)</div>}
        </div>
      </div>

      <div className="remaining-section">
        <div className="remaining-header">
          <span>Projected Remaining</span>
          <span className={s.projected_remaining >= 0 ? 'positive' : 'negative'}>
            {formatCurrency(s.projected_remaining)}
          </span>
        </div>
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{
              width: `${Math.min(100, Math.max(0, ((s.total_income - (s.total_bills_due || 0)) / (s.total_income || 1)) * 100))}%`,
            }}
          />
        </div>
      </div>

      {Object.keys(s.bills_by_category || {}).length > 0 && (
        <div className="category-breakdown">
          <h3>Bills by Category</h3>
          <div className="category-bars">
            {Object.entries(s.bills_by_category).map(([cat, amount]) => (
              <div key={cat} className="category-row">
                <span className="category-name">{cat}</span>
                <div className="category-bar-wrapper">
                  <div
                    className="category-bar-fill"
                    style={{ width: `${(amount / (s.total_bills_due || 1)) * 100}%` }}
                  />
                </div>
                <span className="category-amount">{formatCurrency(amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="upcoming-section">
        <div className="section-header">
          <h3>Upcoming & Overdue Bills</h3>
          <Link to="/bills" className="see-all">View all</Link>
        </div>
        {upcomingBills.length === 0 ? (
          <p className="empty-text">No upcoming bills. <Link to="/bills/new">Add one</Link></p>
        ) : (
          <div className="bill-mini-list">
            {upcomingBills.map((bill) => (
              <div key={bill.id} className={`bill-mini-item status-${bill.status}`}>
                <div className="bill-mini-left">
                  <span className={`status-dot ${bill.status}`} />
                  <div>
                    <div className="bill-mini-title">{bill.title}</div>
                    <div className="bill-mini-meta">{bill.provider_category} &middot; {formatDate(bill.due_date)}</div>
                  </div>
                </div>
                <div className="bill-mini-amount">{formatCurrency(bill.amount)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function formatCurrency(val) {
  const num = parseFloat(val) || 0;
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(num);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
