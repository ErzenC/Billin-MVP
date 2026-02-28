import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

const CATEGORIES = ['all', 'rent', 'electricity', 'water', 'phone', 'tv', 'internet', 'post', 'subscription', 'other'];
const STATUSES = ['all', 'unpaid', 'overdue', 'paid'];

export default function BillsPage() {
  const [bills, setBills] = useState([]);
  const [meta, setMeta] = useState({});
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const fetchBills = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sort: 'due_date_asc', limit: '50' });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      const result = await api.get(`/bills?${params}`);
      setBills(result.data || []);
      setMeta(result.meta || {});
    } catch (err) {
      console.error('Failed to fetch bills:', err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  useEffect(() => { fetchBills(); }, [fetchBills]);

  const handleMarkPaid = async (bill) => {
    if (!confirm(`Mark "${bill.title}" as paid?`)) return;
    try {
      await api.patch(`/bills/${bill.id}`, { status: 'paid' });
      fetchBills();
    } catch (err) {
      alert('Failed to update: ' + err.message);
    }
  };

  const handleDelete = async (bill) => {
    if (!confirm(`Delete "${bill.title}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/bills/${bill.id}`);
      fetchBills();
    } catch (err) {
      alert('Failed to delete: ' + err.message);
    }
  };

  return (
    <div className="bills-page">
      <div className="page-header">
        <h2>Bills</h2>
        <Link to="/bills/new" className="btn btn-primary">+ New Bill</Link>
      </div>

      <div className="filters-bar">
        <div className="filter-group">
          <label>Status:</label>
          <div className="chip-group">
            {STATUSES.map((s) => (
              <button
                key={s}
                className={`chip ${statusFilter === s ? 'active' : ''}`}
                onClick={() => setStatusFilter(s)}
              >
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div className="filter-group">
          <label>Category:</label>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="filter-select">
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="page-loading">Loading bills...</div>
      ) : bills.length === 0 ? (
        <div className="empty-state">
          <p>No bills found.</p>
          <Link to="/bills/new" className="btn btn-primary">Create your first bill</Link>
        </div>
      ) : (
        <div className="bills-list">
          {bills.map((bill) => (
            <div key={bill.id} className={`bill-card status-${bill.status}`}>
              <div className="bill-card-left">
                <span className={`status-dot ${bill.status}`} />
                <div className="bill-card-info">
                  <div className="bill-card-title">{bill.title}</div>
                  <div className="bill-card-meta">
                    <span className="badge badge-category">{bill.provider_category}</span>
                    <span className="bill-card-date">{formatDate(bill.due_date)}</span>
                    <span className={`badge badge-${bill.status}`}>{bill.status}</span>
                  </div>
                </div>
              </div>
              <div className="bill-card-right">
                <div className="bill-card-amount">{formatCurrency(bill.amount)}</div>
                <div className="bill-card-actions">
                  {bill.status !== 'paid' && (
                    <button onClick={() => handleMarkPaid(bill)} className="btn btn-sm btn-success" title="Mark as paid">
                      Paid
                    </button>
                  )}
                  <Link to={`/bills/${bill.id}/edit`} className="btn btn-sm btn-outline" title="Edit">
                    Edit
                  </Link>
                  <button onClick={() => handleDelete(bill)} className="btn btn-sm btn-danger" title="Delete">
                    Del
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {meta.total > 0 && (
        <div className="bills-meta">
          Showing {bills.length} of {meta.total} bill(s)
        </div>
      )}
    </div>
  );
}

function formatCurrency(val) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(parseFloat(val) || 0);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
