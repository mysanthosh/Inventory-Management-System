const { Supplier, Product } = require('../models');

const getSuppliers = async (req, res) => {
  try {
    const suppliers = await Supplier.findAll({
      include: [{ model: Product, attributes: ['id', 'sku', 'name'], through: { attributes: [] } }],
      order: [['name', 'ASC']],
    });
    res.json(suppliers);
  } catch (error) {
    console.error('Get Suppliers Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const createSupplier = async (req, res) => {
  try {
    const { name, contactPerson, email, phone, address } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Supplier name is required' });
    }

    const existing = await Supplier.findOne({ where: { name: name.trim() } });
    if (existing) {
      return res.status(400).json({ message: 'Supplier name already exists' });
    }

    const supplier = await Supplier.create({
      name: name.trim(),
      contactPerson: contactPerson || '',
      email: email || '',
      phone: phone || '',
      address: address || '',
    });

    res.status(201).json({ message: 'Supplier created successfully', supplier });
  } catch (error) {
    console.error('Create Supplier Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const updateSupplier = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, contactPerson, email, phone, address } = req.body;

    const supplier = await Supplier.findByPk(id);
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    if (name && name.trim() !== supplier.name) {
      const existing = await Supplier.findOne({ where: { name: name.trim() } });
      if (existing) {
        return res.status(400).json({ message: 'Supplier name already exists' });
      }
      supplier.name = name.trim();
    }

    supplier.contactPerson = contactPerson !== undefined ? contactPerson : supplier.contactPerson;
    supplier.email = email !== undefined ? email : supplier.email;
    supplier.phone = phone !== undefined ? phone : supplier.phone;
    supplier.address = address !== undefined ? address : supplier.address;

    await supplier.save();
    res.json({ message: 'Supplier updated successfully', supplier });
  } catch (error) {
    console.error('Update Supplier Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const deleteSupplier = async (req, res) => {
  try {
    const { id } = req.params;
    const supplier = await Supplier.findByPk(id);
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }
    await supplier.destroy();
    res.json({ message: 'Supplier deleted successfully' });
  } catch (error) {
    console.error('Delete Supplier Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

module.exports = { getSuppliers, createSupplier, updateSupplier, deleteSupplier };
