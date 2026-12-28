const bcrypt = require('bcryptjs');
const {
  sequelize,
  Role,
  User,
  Category,
  Supplier,
  Product,
  ProductSupplier,
  StockTransaction,
} = require('../models');

async function seedDatabase() {
  await sequelize.sync();

  // 1. Seed Roles
  const roleNames = ['Admin', 'Editor', 'Viewer'];
  const roleMap = {};
  for (const name of roleNames) {
    const [role] = await Role.findOrCreate({ where: { name } });
    roleMap[name] = role;
  }

  // 2. Seed Default Users
  const adminEmail = 'admin@warehouse.com';
  let adminUser = await User.findOne({ where: { email: adminEmail } });
  if (!adminUser) {
    const hashedPassword = await bcrypt.hash('Admin@123456', 10);
    adminUser = await User.create({
      name: 'System Administrator',
      email: adminEmail,
      password: hashedPassword,
      roleId: roleMap.Admin.id,
      isActive: true,
    });
    console.log('Seeded default Admin user (admin@warehouse.com / Admin@123456)');
  }

  const staffEmail = 'staff@warehouse.com';
  let staffUser = await User.findOne({ where: { email: staffEmail } });
  if (!staffUser) {
    const hashedPassword = await bcrypt.hash('Staff@123456', 10);
    staffUser = await User.create({
      name: 'Warehouse Staff',
      email: staffEmail,
      password: hashedPassword,
      roleId: roleMap.Editor.id,
      isActive: true,
    });
  }

  const managerEmail = 'viewer@warehouse.com';
  let viewerUser = await User.findOne({ where: { email: managerEmail } });
  if (!viewerUser) {
    const hashedPassword = await bcrypt.hash('Viewer@123456', 10);
    viewerUser = await User.create({
      name: 'Operations Manager',
      email: managerEmail,
      password: hashedPassword,
      roleId: roleMap.Viewer.id,
      isActive: true,
    });
  }

  // 3. Seed Sample Retail Dataset if empty
  const productCount = await Product.count();
  if (productCount === 0) {
    console.log('Seeding initial retail inventory catalog, valuations, and 14-day transaction history...');

    const sampleCategories = [
      { name: 'Electronics', description: 'Consumer electronics, accessories, and smart devices' },
      { name: 'Groceries', description: 'Packaged food items, pantry staples, and beverages' },
      { name: 'Clothing', description: 'Apparel, footwear, and seasonal garments' },
      { name: 'Furniture', description: 'Home and office ergonomic furniture items' },
      { name: 'Toys', description: 'STEM kits, board games, and recreational toys' },
    ];

    const catRecords = {};
    for (const c of sampleCategories) {
      const [record] = await Category.findOrCreate({ where: { name: c.name }, defaults: c });
      catRecords[c.name] = record;
    }

    const sampleSuppliers = [
      { name: 'Apex Global Supply', contactPerson: 'David Chen', email: 'orders@apexglobal.com', phone: '+1-555-0101', address: '120 Logistics Way, Seattle, WA' },
      { name: 'Nordic Fresh Distributors', contactPerson: 'Elena Rostova', email: 'supply@nordicfresh.com', phone: '+1-555-0102', address: '45 Harbor Blvd, Newark, NJ' },
      { name: 'Metro Apparel Co.', contactPerson: 'Marcus Bell', email: 'sales@metroapparel.com', phone: '+1-555-0103', address: '890 Fashion Ave, Los Angeles, CA' },
      { name: 'Prime Home & Living', contactPerson: 'Sarah Jenkins', email: 'vendors@primehome.com', phone: '+1-555-0104', address: '310 Industrial Pkwy, Austin, TX' },
      { name: 'BrightPlay Wholesale', contactPerson: 'Liam Patel', email: 'dispatch@brightplay.com', phone: '+1-555-0105', address: '77 Commerce St, Chicago, IL' },
    ];

    const supRecords = [];
    for (const s of sampleSuppliers) {
      const [record] = await Supplier.findOrCreate({ where: { name: s.name }, defaults: s });
      supRecords.push(record);
    }

    const sampleProducts = [
      { sku: 'SKU-EL-1001', name: 'Wireless Noise-Cancelling Headphones', category: 'Electronics', unitPrice: 189.99, leadTimeDays: 5, quantity: 42, lowStockThreshold: 15, supplierIdx: 0 },
      { sku: 'SKU-EL-1002', name: 'USB-C 65W Fast Charger', category: 'Electronics', unitPrice: 34.50, leadTimeDays: 3, quantity: 8, lowStockThreshold: 15, supplierIdx: 0 },
      { sku: 'SKU-EL-1003', name: '27-inch 4K UHD Monitor', category: 'Electronics', unitPrice: 349.00, leadTimeDays: 7, quantity: 19, lowStockThreshold: 10, supplierIdx: 0 },
      { sku: 'SKU-EL-1004', name: 'Bluetooth Mechanical Keyboard', category: 'Electronics', unitPrice: 119.00, leadTimeDays: 4, quantity: 0, lowStockThreshold: 8, supplierIdx: 0 },
      { sku: 'SKU-GR-2001', name: 'Organic Arabica Coffee Beans (1kg)', category: 'Groceries', unitPrice: 24.99, leadTimeDays: 3, quantity: 65, lowStockThreshold: 20, supplierIdx: 1 },
      { sku: 'SKU-GR-2002', name: 'Extra Virgin Olive Oil (750ml)', category: 'Groceries', unitPrice: 18.75, leadTimeDays: 4, quantity: 12, lowStockThreshold: 15, supplierIdx: 1 },
      { sku: 'SKU-GR-2003', name: 'Almond Milk Barista Pack (12x)', category: 'Groceries', unitPrice: 32.00, leadTimeDays: 2, quantity: 90, lowStockThreshold: 25, supplierIdx: 1 },
      { sku: 'SKU-CL-3001', name: 'Cotton Crewneck T-Shirt (M)', category: 'Clothing', unitPrice: 22.00, leadTimeDays: 5, quantity: 110, lowStockThreshold: 30, supplierIdx: 2 },
      { sku: 'SKU-CL-3002', name: 'Waterproof Trail Jacket (L)', category: 'Clothing', unitPrice: 128.50, leadTimeDays: 6, quantity: 6, lowStockThreshold: 10, supplierIdx: 2 },
      { sku: 'SKU-CL-3003', name: 'Running Sneakers (Size 10)', category: 'Clothing', unitPrice: 89.99, leadTimeDays: 5, quantity: 28, lowStockThreshold: 12, supplierIdx: 2 },
      { sku: 'SKU-FN-4001', name: 'Ergonomic Mesh Office Chair', category: 'Furniture', unitPrice: 279.00, leadTimeDays: 8, quantity: 14, lowStockThreshold: 8, supplierIdx: 3 },
      { sku: 'SKU-FN-4002', name: 'Standing Desk Converter', category: 'Furniture', unitPrice: 195.00, leadTimeDays: 7, quantity: 5, lowStockThreshold: 6, supplierIdx: 3 },
      { sku: 'SKU-TY-5001', name: 'STEM Robotics Starter Kit', category: 'Toys', unitPrice: 64.99, leadTimeDays: 4, quantity: 33, lowStockThreshold: 10, supplierIdx: 4 },
      { sku: 'SKU-TY-5002', name: 'Wooden Strategy Board Game', category: 'Toys', unitPrice: 39.50, leadTimeDays: 4, quantity: 9, lowStockThreshold: 12, supplierIdx: 4 },
    ];

    const createdProducts = [];
    for (const p of sampleProducts) {
      const prod = await Product.create({
        sku: p.sku,
        name: p.name,
        description: `${p.name} stocked under ${p.category}`,
        unitPrice: p.unitPrice,
        leadTimeDays: p.leadTimeDays,
        categoryId: catRecords[p.category].id,
        quantity: p.quantity,
        lowStockThreshold: p.lowStockThreshold,
      });
      await ProductSupplier.create({
        productId: prod.id,
        supplierId: supRecords[p.supplierIdx].id,
      });
      createdProducts.push({ prod, supplierId: supRecords[p.supplierIdx].id });
    }

    // Seed 14 days of realistic transactions for accurate Demand Forecasting & Waste Valuation
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const sampleNotesOut = [
      '[Sale / Dispatch] - Fulfilled Retail Order #PO-4012',
      '[Sale / Dispatch] - Store replenishment transfer',
      '[Sale / Dispatch] - Online fulfillment batch',
      '[Waste / Spillage] - Damaged outer packaging during handling',
      '[Expired] - Removed expired perishable lot from shelf',
      '[Damaged / Broken] - Cracked during transit audit',
    ];

    for (let dayOffset = 13; dayOffset >= 0; dayOffset--) {
      const baseTime = now - dayOffset * dayMs;
      for (let k = 0; k < 4; k++) {
        const pick = createdProducts[(dayOffset * 4 + k) % createdProducts.length];
        const isIn = k === 0;
        await StockTransaction.create({
          productId: pick.prod.id,
          userId: k === 0 ? adminUser.id : staffUser.id,
          supplierId: isIn ? pick.supplierId : null,
          type: isIn ? 'IN' : 'OUT',
          quantity: isIn ? 18 + ((dayOffset + k) % 20) : 2 + ((dayOffset + k) % 7),
          notes: isIn
            ? `Scheduled warehouse delivery batch #B-${100 + dayOffset * 10 + k}`
            : sampleNotesOut[(dayOffset + k) % sampleNotesOut.length],
          createdAt: new Date(baseTime + k * 3600 * 1000),
          updatedAt: new Date(baseTime + k * 3600 * 1000),
        });
      }
    }
    console.log('Sample retail inventory and 14-day forecasting history seeded successfully.');
  }
}

module.exports = seedDatabase;
