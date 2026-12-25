const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { User, Role, UserSession, PasswordResetToken } = require('../models');
const { JWT_SECRET } = require('../middleware/auth');
const { sendEmail } = require('../utils/mailer');

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({
      where: { email: email.trim().toLowerCase() },
      include: [{ model: Role, attributes: ['id', 'name'] }],
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account has been deactivated. Please contact an admin.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const roleName = user.Role ? user.Role.name : 'Viewer';
    const token = jwt.sign(
      { id: user.id, email: user.email, role: roleName },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000);
    await UserSession.create({
      userId: user.id,
      token,
      lastActivityAt: new Date(),
      expiresAt,
    });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: roleName,
      },
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const logout = async (req, res) => {
  try {
    if (req.token) {
      await UserSession.destroy({ where: { token: req.token } });
    }
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const getMe = async (req, res) => {
  res.json({ user: req.user });
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: 'Current password and new password (min 6 chars) are required' });
    }

    const user = await User.findByPk(req.user.id);
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Change Password Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email address is required' });
    }

    const user = await User.findOne({ where: { email: email.trim().toLowerCase() } });
    if (user && user.isActive) {
      const resetToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await PasswordResetToken.destroy({ where: { userId: user.id } });
      await PasswordResetToken.create({
        userId: user.id,
        token: resetToken,
        expiresAt,
      });

      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
      const resetLink = `${frontendUrl}/reset-password?token=${resetToken}`;

      await sendEmail({
        to: user.email,
        subject: 'Password Reset Request - Inventory Management System',
        text: `Reset your password here: ${resetLink}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto;">
            <h2 style="color: #0284c7;">Inventory Management System</h2>
            <p>Hello ${user.name},</p>
            <p>Click the button below to reset your password. This link expires in 1 hour.</p>
            <p><a href="${resetLink}" style="display:inline-block;padding:10px 20px;background:#0284c7;color:#fff;text-decoration:none;border-radius:6px;">Reset Password</a></p>
            <p style="font-size:12px;color:#64748b;">If you did not request this, you can safely ignore this email.</p>
          </div>
        `,
      });
    }

    res.json({ message: 'If that email is registered, a password reset link has been sent.' });
  } catch (error) {
    console.error('Forgot Password Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password || password.length < 6) {
      return res.status(400).json({ message: 'Valid token and password (min 6 chars) are required' });
    }

    const record = await PasswordResetToken.findOne({ where: { token } });
    if (!record || new Date() > new Date(record.expiresAt)) {
      if (record) await record.destroy();
      return res.status(400).json({ message: 'Reset link is invalid or has expired' });
    }

    const user = await User.findByPk(record.userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.password = await bcrypt.hash(password, 10);
    await user.save();

    // Revoke all active sessions for security
    await UserSession.destroy({ where: { userId: user.id } });
    await record.destroy();

    res.json({ message: 'Password has been reset successfully. Please sign in.' });
  } catch (error) {
    console.error('Reset Password Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

module.exports = { login, logout, getMe, changePassword, forgotPassword, resetPassword };
