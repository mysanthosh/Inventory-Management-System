const { DataTypes } = require('sequelize');
const { sequelize, dbDialect } = require('../config/db');

const Role = sequelize.define('Role', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(50), allowNull: false, unique: true },
}, { timestamps: false });

const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(120), allowNull: false },
  email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  password: { type: DataTypes.STRING(255), allowNull: false },
  roleId: { type: DataTypes.INTEGER, allowNull: false },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
});

const UserSession = sequelize.define('UserSession', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  token: { type: DataTypes.TEXT, allowNull: false },
  lastActivityAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
});

const PasswordResetToken = sequelize.define('PasswordResetToken', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  token: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
});

const Category = sequelize.define('Category', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(120), allowNull: false, unique: true },
  description: { type: DataTypes.TEXT, defaultValue: '' },
});

const Supplier = sequelize.define('Supplier', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  contactPerson: { type: DataTypes.STRING(120), defaultValue: '' },
  email: { type: DataTypes.STRING(150), defaultValue: '' },
  phone: { type: DataTypes.STRING(50), defaultValue: '' },
  address: { type: DataTypes.TEXT, defaultValue: '' },
});

const Product = sequelize.define('Product', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  sku: { type: DataTypes.STRING(80), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(180), allowNull: false },
  description: { type: DataTypes.TEXT, defaultValue: '' },
  unitPrice: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 25.0 },
  leadTimeDays: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 5 },
  quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  lowStockThreshold: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 10 },
  categoryId: { type: DataTypes.INTEGER, allowNull: false },
});

const ProductSupplier = sequelize.define('ProductSupplier', {
  productId: { type: DataTypes.INTEGER, primaryKey: true },
  supplierId: { type: DataTypes.INTEGER, primaryKey: true },
}, { timestamps: false });

const StockTransaction = sequelize.define('StockTransaction', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  productId: { type: DataTypes.INTEGER, allowNull: false },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  supplierId: { type: DataTypes.INTEGER, allowNull: true },
  type: { type: DataTypes.STRING(10), allowNull: false, validate: { isIn: [['IN', 'OUT']] } },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  notes: { type: DataTypes.TEXT, defaultValue: '' },
});

// Associations
Role.hasMany(User, { foreignKey: 'roleId' });
User.belongsTo(Role, { foreignKey: 'roleId' });

User.hasMany(UserSession, { foreignKey: 'userId', onDelete: 'CASCADE' });
UserSession.belongsTo(User, { foreignKey: 'userId' });

User.hasMany(PasswordResetToken, { foreignKey: 'userId', onDelete: 'CASCADE' });
PasswordResetToken.belongsTo(User, { foreignKey: 'userId' });

Category.hasMany(Product, { foreignKey: 'categoryId' });
Product.belongsTo(Category, { foreignKey: 'categoryId' });

Product.belongsToMany(Supplier, { through: ProductSupplier, foreignKey: 'productId', otherKey: 'supplierId' });
Supplier.belongsToMany(Product, { through: ProductSupplier, foreignKey: 'supplierId', otherKey: 'productId' });

Product.hasMany(StockTransaction, { foreignKey: 'productId', onDelete: 'CASCADE' });
StockTransaction.belongsTo(Product, { foreignKey: 'productId' });

User.hasMany(StockTransaction, { foreignKey: 'userId' });
StockTransaction.belongsTo(User, { foreignKey: 'userId' });

Supplier.hasMany(StockTransaction, { foreignKey: 'supplierId' });
StockTransaction.belongsTo(Supplier, { foreignKey: 'supplierId' });

module.exports = {
  sequelize,
  dbDialect,
  Role,
  User,
  UserSession,
  PasswordResetToken,
  Category,
  Supplier,
  Product,
  ProductSupplier,
  StockTransaction,
};
