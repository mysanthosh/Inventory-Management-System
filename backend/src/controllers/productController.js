const { Product, Category, Supplier, ProductSupplier, sequelize } = require('../models');

const getProducts = async (req, res) => {
  try {
    const products = await Product.findAll({
      include: [
        { model: Category, attributes: ['id', 'name'] },
        {
          model: Supplier,
          attributes: ['id', 'name', 'contactPerson', 'email', 'phone', 'address'],
          through: { attributes: [] },
        },
      ],
      order: [['name', 'ASC']],
    });
    res.json(products);
  } catch (error) {
    console.error('Get Products Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const createProduct = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { sku, name, description, categoryId, unitPrice = 25, leadTimeDays = 5, quantity = 0, lowStockThreshold = 10, supplierIds = [] } = req.body;

    if (!sku || !name || !categoryId) {
      await transaction.rollback();
      return res.status(400).json({ message: 'SKU, name, and category are required' });
    }

    const existing = await Product.findOne({ where: { sku: sku.trim() } });
    if (existing) {
      await transaction.rollback();
      return res.status(400).json({ message: 'SKU already exists' });
    }

    const product = await Product.create(
      {
        sku: sku.trim(),
        name: name.trim(),
        description: description || '',
        categoryId,
        unitPrice: Math.max(0, parseFloat(unitPrice) || 25),
        leadTimeDays: Math.max(1, parseInt(leadTimeDays, 10) || 5),
        quantity: Math.max(0, parseInt(quantity, 10) || 0),
        lowStockThreshold: Math.max(0, parseInt(lowStockThreshold, 10) || 10),
      },
      { transaction }
    );

    if (Array.isArray(supplierIds) && supplierIds.length > 0) {
      const mappings = supplierIds.map((sid) => ({ productId: product.id, supplierId: sid }));
      await ProductSupplier.bulkCreate(mappings, { transaction });
    }

    await transaction.commit();

    const created = await Product.findByPk(product.id, {
      include: [
        { model: Category, attributes: ['id', 'name'] },
        { model: Supplier, attributes: ['id', 'name'], through: { attributes: [] } },
      ],
    });

    res.status(201).json({ message: 'Product created successfully', product: created });
  } catch (error) {
    await transaction.rollback();
    console.error('Create Product Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const updateProduct = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { sku, name, description, categoryId, unitPrice, leadTimeDays, lowStockThreshold, supplierIds } = req.body;

    const product = await Product.findByPk(id);
    if (!product) {
      await transaction.rollback();
      return res.status(404).json({ message: 'Product not found' });
    }

    if (sku && sku.trim() !== product.sku) {
      const existing = await Product.findOne({ where: { sku: sku.trim() } });
      if (existing) {
        await transaction.rollback();
        return res.status(400).json({ message: 'SKU already exists' });
      }
      product.sku = sku.trim();
    }

    if (name !== undefined) product.name = name.trim();
    if (description !== undefined) product.description = description;
    if (categoryId !== undefined) product.categoryId = categoryId;
    if (unitPrice !== undefined) product.unitPrice = Math.max(0, parseFloat(unitPrice) || 0);
    if (leadTimeDays !== undefined) product.leadTimeDays = Math.max(1, parseInt(leadTimeDays, 10) || 5);
    if (lowStockThreshold !== undefined) product.lowStockThreshold = Math.max(0, parseInt(lowStockThreshold, 10) || 0);

    await product.save({ transaction });

    if (Array.isArray(supplierIds)) {
      await ProductSupplier.destroy({ where: { productId: product.id }, transaction });
      if (supplierIds.length > 0) {
        const mappings = supplierIds.map((sid) => ({ productId: product.id, supplierId: sid }));
        await ProductSupplier.bulkCreate(mappings, { transaction });
      }
    }

    await transaction.commit();

    const updated = await Product.findByPk(product.id, {
      include: [
        { model: Category, attributes: ['id', 'name'] },
        { model: Supplier, attributes: ['id', 'name'], through: { attributes: [] } },
      ],
    });

    res.json({ message: 'Product updated successfully', product: updated });
  } catch (error) {
    await transaction.rollback();
    console.error('Update Product Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findByPk(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    await product.destroy();
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete Product Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

module.exports = { getProducts, createProduct, updateProduct, deleteProduct };
