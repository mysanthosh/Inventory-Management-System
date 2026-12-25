const bcrypt = require('bcryptjs');
const { User, Role, UserSession } = require('../models');
const { sendEmail } = require('../utils/mailer');

const getUsers = async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: ['id', 'name', 'email', 'roleId', 'isActive', 'createdAt'],
      include: [{ model: Role, attributes: ['id', 'name'] }],
      order: [['createdAt', 'DESC']],
    });
    res.json(users);
  } catch (error) {
    console.error('Get Users Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const getRoles = async (req, res) => {
  try {
    const roles = await Role.findAll({ order: [['id', 'ASC']] });
    res.json(roles);
  } catch (error) {
    console.error('Get Roles Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const createUser = async (req, res) => {
  try {
    const { name, email, password, roleId } = req.body;
    if (!name || !email || !password || !roleId) {
      return res.status(400).json({ message: 'Name, email, password, and role are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(400).json({ message: 'Email address is already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      roleId,
      isActive: true,
    });

    await sendEmail({
      to: normalizedEmail,
      subject: 'Account Created - Inventory Management System',
      text: `Hello ${name}, your account has been created. Email: ${normalizedEmail}`,
      html: `
        <div style="font-family: Arial, sans-serif;">
          <h2 style="color: #0284c7;">Inventory Management System</h2>
          <p>Hello ${name},</p>
          <p>An account has been created for you in the Inventory Management System.</p>
          <p><strong>Email:</strong> ${normalizedEmail}</p>
        </div>
      `,
    });

    const created = await User.findByPk(user.id, {
      attributes: ['id', 'name', 'email', 'roleId', 'isActive', 'createdAt'],
      include: [{ model: Role, attributes: ['id', 'name'] }],
    });

    res.status(201).json({ message: 'User created successfully', user: created });
  } catch (error) {
    console.error('Create User Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, roleId, isActive } = req.body;

    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (parseInt(id, 10) === req.user.id && isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own active administrator account' });
    }

    if (name !== undefined) user.name = name.trim();
    if (roleId !== undefined) user.roleId = roleId;
    if (isActive !== undefined) user.isActive = Boolean(isActive);

    await user.save();

    // Immediately terminate active JWT sessions if deactivated
    if (user.isActive === false) {
      await UserSession.destroy({ where: { userId: user.id } });
    }

    const updated = await User.findByPk(user.id, {
      attributes: ['id', 'name', 'email', 'roleId', 'isActive', 'createdAt'],
      include: [{ model: Role, attributes: ['id', 'name'] }],
    });

    res.json({ message: 'User updated successfully', user: updated });
  } catch (error) {
    console.error('Update User Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (parseInt(id, 10) === req.user.id) {
      return res.status(400).json({ message: 'You cannot deactivate your own account' });
    }

    user.isActive = !user.isActive;
    await user.save();

    if (!user.isActive) {
      await UserSession.destroy({ where: { userId: user.id } });
    }

    res.json({
      message: `User ${user.isActive ? 'activated' : 'deactivated and sessions revoked'} successfully`,
      isActive: user.isActive,
    });
  } catch (error) {
    console.error('Toggle User Status Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

module.exports = { getUsers, getRoles, createUser, updateUser, toggleUserStatus };
