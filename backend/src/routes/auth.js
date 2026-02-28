const express = require('express');
const authService = require('../services/authService');
const { validate, isEmail, isMinLength } = require('../middleware/validate');

const router = express.Router();

// POST /api/auth/register
router.post(
  '/register',
  validate({
    email: isEmail,
    password: isMinLength('Password', 8),
  }),
  async (req, res, next) => {
    try {
      const { email, password, display_name } = req.body;
      const result = await authService.register(email, password, display_name);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/login
router.post(
  '/login',
  validate({
    email: isEmail,
    password: isMinLength('Password', 1),
  }),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const result = await authService.login(email, password);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/refresh
router.post('/refresh', async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) {
      return res.status(400).json({ error: 'refresh_token is required' });
    }
    const result = await authService.refresh(refresh_token);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    if (refresh_token) {
      await authService.logout(refresh_token);
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
