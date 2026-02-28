import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';

const CATEGORIES = ['rent', 'electricity', 'water', 'phone', 'tv', 'internet', 'post', 'subscription', 'other'];

export default function BillFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    provider_category: 'other',
    amount: '',
    currency: 'EUR',
    due_date: '',
    frequency: 'monthly',
    notes: '',
    customer_ref: '',
    reminder_7: true,
    reminder_1: true,
    reminder_0: false,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(isEdit);

  useEffect(() => {
    if (isEdit) {
      api.get(`/bills/${id}`)
        .then((bill) => {
          setForm({
            title: bill.title || '',
            provider_category: bill.provider_category || 'other',
            amount: bill.amount?.toString() || '',
            currency: bill.currency || 'EUR',
            due_date: bill.due_date ? bill.due_date.slice(0, 10) : '',
            frequency: bill.frequency || 'monthly',
            notes: bill.notes || '',
            customer_ref: bill.customer_ref || '',
            reminder_7: bill.reminders?.some((r) => r.advance_days === 7) || false,
            reminder_1: bill.reminders?.some((r) => r.advance_days === 1) || false,
            reminder_0: bill.reminders?.some((r) => r.advance_days === 0) || false,
          });
        })
        .catch((err) => setError('Failed to load bill: ' + err.message))
        .finally(() => setFetching(false));
    }
  }, [id, isEdit]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const reminders = [];
    if (form.reminder_7) reminders.push({ advance_days: 7 });
    if (form.reminder_1) reminders.push({ advance_days: 1 });
    if (form.reminder_0) reminders.push({ advance_days: 0 });

    const payload = {
      title: form.title,
      provider_category: form.provider_category,
      amount: parseFloat(form.amount),
      currency: form.currency,
      due_date: form.due_date,
      frequency: form.frequency,
      notes: form.notes || undefined,
      customer_ref: form.customer_ref || undefined,
      reminders: isEdit ? undefined : reminders,
    };

    try {
      if (isEdit) {
        await api.patch(`/bills/${id}`, payload);
      } else {
        await api.post('/bills', payload);
      }
      navigate('/bills');
    } catch (err) {
      setError(err.message || 'Failed to save bill');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) return <div className="page-loading">Loading bill...</div>;

  return (
    <div className="bill-form-page">
      <div className="page-header">
        <h2>{isEdit ? 'Edit Bill' : 'New Bill'}</h2>
      </div>

      <form onSubmit={handleSubmit} className="bill-form">
        {error && <div className="alert alert-error">{error}</div>}

        <div className="form-row">
          <div className="form-group flex-2">
            <label htmlFor="title">Title *</label>
            <input id="title" name="title" value={form.title} onChange={handleChange} placeholder="Apartment Rent" required />
          </div>
          <div className="form-group flex-1">
            <label htmlFor="provider_category">Category</label>
            <select id="provider_category" name="provider_category" value={form.provider_category} onChange={handleChange}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group flex-1">
            <label htmlFor="amount">Amount *</label>
            <input id="amount" name="amount" type="number" step="0.01" min="0.01" value={form.amount} onChange={handleChange} placeholder="950.00" required />
          </div>
          <div className="form-group flex-1">
            <label htmlFor="currency">Currency</label>
            <select id="currency" name="currency" value={form.currency} onChange={handleChange}>
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
              <option value="GBP">GBP</option>
              <option value="CHF">CHF</option>
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group flex-1">
            <label htmlFor="due_date">Due Date *</label>
            <input id="due_date" name="due_date" type="date" value={form.due_date} onChange={handleChange} required />
          </div>
          <div className="form-group flex-1">
            <label htmlFor="frequency">Frequency</label>
            <select id="frequency" name="frequency" value={form.frequency} onChange={handleChange}>
              <option value="monthly">Monthly</option>
              <option value="one_time">One-time</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="customer_ref">Customer Reference</label>
          <input id="customer_ref" name="customer_ref" value={form.customer_ref} onChange={handleChange} placeholder="KNR-12345 (optional)" />
        </div>

        <div className="form-group">
          <label htmlFor="notes">Notes</label>
          <textarea id="notes" name="notes" value={form.notes} onChange={handleChange} placeholder="Any extra notes..." rows={3} />
        </div>

        {!isEdit && (
          <div className="form-group">
            <label>Reminders</label>
            <div className="checkbox-group">
              <label className="checkbox-label">
                <input type="checkbox" name="reminder_7" checked={form.reminder_7} onChange={handleChange} />
                7 days before
              </label>
              <label className="checkbox-label">
                <input type="checkbox" name="reminder_1" checked={form.reminder_1} onChange={handleChange} />
                1 day before
              </label>
              <label className="checkbox-label">
                <input type="checkbox" name="reminder_0" checked={form.reminder_0} onChange={handleChange} />
                On due date
              </label>
            </div>
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={() => navigate('/bills')}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Saving...' : isEdit ? 'Update Bill' : 'Create Bill'}
          </button>
        </div>
      </form>
    </div>
  );
}
