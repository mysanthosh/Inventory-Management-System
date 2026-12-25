const jwt = require('jsonwebtoken');
const { User, Role, UserSession } = require('../models');

const JWT_SECRET = process.env.JWT_SECRET || 'inventory_cloud_jwt_secret_key_2026';
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication token required' });
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ message: 'Session expired or invalid token' });
    }

    // Verify active session exists in DB (enforces immediate revocation on logout or deactivation)
    const session = await UserSession.findOne({ where: { token, userId: decoded.id } });
    if (!session) {
      return res.status(401).json({ message: 'Session has been revoked. Please sign in again.' });
    }

    // Enforce 30-minute inactivity timeout server-side
    const now = new Date();
    if (session.lastActivityAt && now - new Date(session.lastActivityAt) > INACTIVITY_TIMEOUT_MS) {
      await session.destroy();
      return res.status(401).json({ message: 'Session timed out due to inactivity.' });
    }

    const user = await User.findByPk(decoded.id, {
      include: [{ model: Role, attributes: ['id', 'name'] }],
    });

    if (!user || !user.isActive) {
      await UserSession.destroy({ where: { userId: decoded.id } });
      return res.status(403).json({ message: 'Account is deactivated. Please contact an administrator.' });
    }

    // Update last activity timestamp
    session.lastActivityAt = now;
    await session.save();

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.Role ? user.Role.name : 'Viewer',
      roleId: user.roleId,
    };
    req.token = token;
    next();
  } catch (error) {
    console.error('Auth Middleware Error:', error);
    return res.status(500).json({ message: 'Authentication check failed' });
  }
};

const authorize = (allowedRoles = []) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied: insufficient permissions' });
    }
    next();
  };
};

module.exports = { authenticate, authorize, JWT_SECRET };
