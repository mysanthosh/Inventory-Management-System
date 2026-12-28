const { Op } = require('sequelize');
const {
  Product,
  Category,
  Supplier,
  StockTransaction,
  User,
  sequelize,
  dbDialect,
} = require('../models');
const { emitMetric } = require('../utils/cloudMetrics');
const { publishInventoryAlert } = require('../utils/snsNotifier');
const { writeAuditEvent } = require('../utils/dynamoAudit');
const { enqueueInventoryJob } = require('../utils/sqsQueue');
const { getInstanceMetadata } = require('../utils/ec2Metadata');

const WASTE_REASON_TAGS = ['Waste / Spillage', 'Damaged / Broken', 'Expired'];

function parseReasonTag(notes = '') {
  const match = /^\[([^\]]+)\]/.exec(notes.trim());
  return match ? match[1] : 'Sale / Dispatch';
}

const getInventoryList = async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', categoryId, supplierId, status } = req.query;
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const where = {};
    const likeOp = dbDialect === 'postgres' || dbDialect === 'postgresql' ? Op.iLike : Op.like;

    if (search) {
      where[Op.or] = [
        { name: { [likeOp]: `%${search}%` } },
        { sku: { [likeOp]: `%${search}%` } },
      ];
    }

    if (categoryId) where.categoryId = categoryId;

    if (status) {
      if (status === 'Out of Stock') {
        where.quantity = 0;
      } else if (status === 'Low Stock') {
        where.quantity = { [Op.gt]: 0, [Op.lte]: sequelize.col('Product.lowStockThreshold') };
      } else if (status === 'In Stock') {
        where.quantity = { [Op.gt]: sequelize.col('Product.lowStockThreshold') };
      }
    }

    const supplierInclude = {
      model: Supplier,
      attributes: ['id', 'name', 'contactPerson', 'email', 'phone', 'address'],
      through: { attributes: [] },
    };
    if (supplierId) supplierInclude.where = { id: supplierId };

    const { count, rows } = await Product.findAndCountAll({
      where,
      include: [
        { model: Category, attributes: ['id', 'name'] },
        supplierInclude,
      ],
      distinct: true,
      limit: parseInt(limit, 10),
      offset,
      order: [['name', 'ASC']],
    });

    res.json({
      total: count,
      page: parseInt(page, 10),
      totalPages: Math.ceil(count / parseInt(limit, 10)),
      products: rows,
    });
  } catch (error) {
    console.error('Get Inventory List Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const receiveStock = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { productId, quantity, supplierId, notes } = req.body;
    const qtyVal = parseInt(quantity, 10);

    if (!productId || !qtyVal || qtyVal <= 0) {
      await transaction.rollback();
      return res.status(400).json({ message: 'Product ID and valid positive quantity are required' });
    }

    const product = await Product.findByPk(productId, { transaction });
    if (!product) {
      await transaction.rollback();
      return res.status(404).json({ message: 'Product not found' });
    }

    product.quantity += qtyVal;
    await product.save({ transaction });

    const stockTx = await StockTransaction.create(
      {
        productId,
        userId: req.user.id,
        supplierId: supplierId || null,
        type: 'IN',
        quantity: qtyVal,
        notes: notes || 'Stock received',
      },
      { transaction }
    );

    await transaction.commit();

    // Emit CloudWatch Custom Metric & DynamoDB Polyglot Audit Log (non-blocking)
    emitMetric('StockInTransactions', 1);
    emitMetric('UnitsReceived', qtyVal);
    getInstanceMetadata()
      .then((meta) =>
        writeAuditEvent({
          eventType: 'STOCK_IN',
          actor: req.user.name,
          sku: product.sku,
          productName: product.name,
          quantityDelta: qtyVal,
          details: notes || 'Stock received',
          servingNode: meta.instanceId,
        })
      )
      .catch(() => {});

    res.json({
      message: 'Stock received successfully',
      product: {
        id: product.id,
        name: product.name,
        sku: product.sku,
        quantity: product.quantity,
      },
      transaction: stockTx,
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Receive Stock Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const deductStock = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { productId, quantity, notes } = req.body;
    const qtyVal = parseInt(quantity, 10);

    if (!productId || !qtyVal || qtyVal <= 0) {
      await transaction.rollback();
      return res.status(400).json({ message: 'Product ID and valid positive quantity are required' });
    }

    const product = await Product.findByPk(productId, { transaction });
    if (!product) {
      await transaction.rollback();
      return res.status(404).json({ message: 'Product not found' });
    }

    if (product.quantity < qtyVal) {
      await transaction.rollback();
      return res.status(400).json({
        message: `Insufficient stock. Attempted to deduct ${qtyVal}, but only ${product.quantity} are available.`,
      });
    }

    product.quantity -= qtyVal;
    await product.save({ transaction });

    const finalNotes = notes || '[Sale / Dispatch]';
    const stockTx = await StockTransaction.create(
      {
        productId,
        userId: req.user.id,
        type: 'OUT',
        quantity: qtyVal,
        notes: finalNotes,
      },
      { transaction }
    );

    await transaction.commit();

    // Emit CloudWatch Custom Metrics, DynamoDB Polyglot Audit, SQS Queue, & SNS Alerts
    const reasonTag = parseReasonTag(finalNotes);
    emitMetric('StockOutTransactions', 1);
    emitMetric('UnitsDeducted', qtyVal);

    const meta = await getInstanceMetadata();
    writeAuditEvent({
      eventType: WASTE_REASON_TAGS.includes(reasonTag) ? 'WASTE_EVENT' : 'STOCK_OUT',
      actor: req.user.name,
      sku: product.sku,
      productName: product.name,
      quantityDelta: -qtyVal,
      details: finalNotes,
      servingNode: meta.instanceId,
    }).catch(() => {});

    let alertPublished = null;

    if (WASTE_REASON_TAGS.includes(reasonTag)) {
      emitMetric('WasteEvents', 1);
      emitMetric('WasteUnitsLost', qtyVal);
      const wastePayload = {
        sku: product.sku,
        productName: product.name,
        reason: reasonTag,
        quantityLost: qtyVal,
        remainingStock: product.quantity,
        loggedBy: req.user.name,
        notes: finalNotes,
      };
      enqueueInventoryJob('WASTE_AUDIT_JOB', wastePayload).catch(() => {});
      alertPublished = await publishInventoryAlert({
        eventType: 'WASTE_EVENT',
        subject: `[IMS Waste Alert] ${reasonTag}: ${product.name} (-${qtyVal})`,
        payload: wastePayload,
      });
    }

    if (product.quantity <= product.lowStockThreshold) {
      emitMetric('LowStockAlerts', 1);
      const lowPayload = {
        sku: product.sku,
        productName: product.name,
        currentQuantity: product.quantity,
        lowStockThreshold: product.lowStockThreshold,
        status: product.quantity === 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK',
        triggeredBy: req.user.name,
      };
      enqueueInventoryJob('REORDER_EVALUATION_JOB', lowPayload).catch(() => {});
      alertPublished = await publishInventoryAlert({
        eventType: 'LOW_STOCK_ALERT',
        subject: `[IMS Low Stock] ${product.name} (${product.sku}) at ${product.quantity} units`,
        payload: lowPayload,
      });
    }

    res.json({
      message: 'Stock deducted successfully',
      product: {
        id: product.id,
        name: product.name,
        sku: product.sku,
        quantity: product.quantity,
      },
      transaction: stockTx,
      cloudAlert: alertPublished,
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Deduct Stock Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const getTransactions = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit || '50', 10);
    const transactions = await StockTransaction.findAll({
      include: [
        { model: Product, attributes: ['id', 'sku', 'name'] },
        { model: User, attributes: ['id', 'name', 'email'] },
        { model: Supplier, attributes: ['id', 'name'] },
      ],
      order: [['createdAt', 'DESC']],
      limit,
    });
    res.json({ transactions });
  } catch (error) {
    console.error('Get Transactions Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const getWasteAnalytics = async (req, res) => {
  try {
    const outTxs = await StockTransaction.findAll({
      where: { type: 'OUT' },
      include: [{ model: Product, attributes: ['sku', 'name'] }],
      order: [['createdAt', 'DESC']],
    });

    const byReason = {};
    let totalWasteUnits = 0;
    let totalWasteEvents = 0;
    const recentWasteEvents = [];

    for (const tx of outTxs) {
      const reason = parseReasonTag(tx.notes || '');
      if (!byReason[reason]) {
        byReason[reason] = { reason, events: 0, units: 0, isWaste: WASTE_REASON_TAGS.includes(reason) };
      }
      byReason[reason].events += 1;
      byReason[reason].units += tx.quantity;

      if (WASTE_REASON_TAGS.includes(reason)) {
        totalWasteUnits += tx.quantity;
        totalWasteEvents += 1;
        if (recentWasteEvents.length < 10) {
          recentWasteEvents.push({
            id: tx.id,
            sku: tx.Product?.sku || 'N/A',
            productName: tx.Product?.name || 'Unknown',
            reason,
            quantity: tx.quantity,
            notes: tx.notes,
            createdAt: tx.createdAt,
          });
        }
      }
    }

    res.json({
      totalWasteEvents,
      totalWasteUnits,
      breakdown: Object.values(byReason).sort((a, b) => b.units - a.units),
      recentWasteEvents,
    });
  } catch (error) {
    console.error('Waste Analytics Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const getDashboardStats = async (req, res) => {
  try {
    const [totalProducts, totalCategories, totalSuppliers, totalActiveUsers] = await Promise.all([
      Product.count(),
      Category.count(),
      Supplier.count(),
      User.count({ where: { isActive: true } }),
    ]);

    const lowStockAlerts = await Product.findAll({
      where: { quantity: { [Op.lte]: sequelize.col('Product.lowStockThreshold') } },
      include: [{ model: Category, attributes: ['id', 'name'] }],
      order: [['quantity', 'ASC']],
      limit: 20,
    });

    const recentTransactions = await StockTransaction.findAll({
      include: [
        { model: Product, attributes: ['id', 'sku', 'name'] },
        { model: User, attributes: ['id', 'name'] },
      ],
      order: [['createdAt', 'DESC']],
      limit: 10,
    });

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setHours(0, 0, 0, 0);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const weekTxs = await StockTransaction.findAll({
      where: { createdAt: { [Op.gte]: sevenDaysAgo } },
      attributes: ['type', 'quantity', 'createdAt'],
    });

    const dayBuckets = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dayBuckets[key] = { date: key, received: 0, deducted: 0 };
    }

    for (const tx of weekTxs) {
      const key = new Date(tx.createdAt).toISOString().slice(0, 10);
      if (dayBuckets[key]) {
        if (tx.type === 'IN') dayBuckets[key].received += tx.quantity;
        else dayBuckets[key].deducted += tx.quantity;
      }
    }

    res.json({
      summary: {
        totalProducts,
        totalCategories,
        totalSuppliers,
        totalActiveUsers,
        lowStockCount: lowStockAlerts.length,
      },
      lowStockAlerts,
      recentTransactions,
      stockMovement: Object.values(dayBuckets),
    });
  } catch (error) {
    console.error('Get Dashboard Stats Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

module.exports = {
  getInventoryList,
  receiveStock,
  deductStock,
  getTransactions,
  getWasteAnalytics,
  getDashboardStats,
};
