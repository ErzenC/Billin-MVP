const express = require('express');
const billService = require('../services/billService');
const { authenticate } = require('../middleware/auth');
const { validate, isRequired, isPositiveNumber, isDate, isOneOf } = require('../middleware/validate');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// POST /api/bills
router.post(
  '/',
  validate({
    title: isRequired('Title'),
    amount: isPositiveNumber('Amount'),
    due_date: isDate('Due date'),
  }),
  async (req, res, next) => {
    try {
      const bill = await billService.create(req.user.id, req.body);
      res.status(201).json(bill);
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/bills
router.get('/', async (req, res, next) => {
  try {
    const result = await billService.list(req.user.id, req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/bills/:id
router.get('/:id', async (req, res, next) => {
  try {
    const bill = await billService.getById(req.user.id, req.params.id);
    if (!bill) return res.status(404).json({ error: 'Bill not found' });
    res.json(bill);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/bills/:id
router.patch('/:id', async (req, res, next) => {
  try {
    const bill = await billService.update(req.user.id, req.params.id, req.body);
    if (!bill) return res.status(404).json({ error: 'Bill not found' });
    res.json(bill);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/bills/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await billService.remove(req.user.id, req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Bill not found' });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
