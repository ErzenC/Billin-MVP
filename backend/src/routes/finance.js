const express = require('express');
const incomeService = require('../services/incomeService');
const billService = require('../services/billService');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// POST /api/finance/income
router.post('/income', async (req, res, next) => {
  try {
    const entry = await incomeService.create(req.user.id, req.body);
    res.status(201).json(entry);
  } catch (err) {
    next(err);
  }
});

// GET /api/finance/income
router.get('/income', async (req, res, next) => {
  try {
    const entries = await incomeService.list(req.user.id, req.query);
    res.json({ data: entries });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/finance/income/:id
router.patch('/income/:id', async (req, res, next) => {
  try {
    const entry = await incomeService.update(req.user.id, req.params.id, req.body);
    if (!entry) return res.status(404).json({ error: 'Income entry not found' });
    res.json(entry);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/finance/income/:id
router.delete('/income/:id', async (req, res, next) => {
  try {
    const deleted = await incomeService.remove(req.user.id, req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Income entry not found' });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// GET /api/finance/snapshot
router.get('/snapshot', async (req, res, next) => {
  try {
    const now = new Date();
    const month = req.query.month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const snapshot = await billService.getSnapshot(req.user.id, month);
    res.json(snapshot);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
