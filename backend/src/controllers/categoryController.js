const { Category, Product } = require('../models');

const getCategories = async (req, res) => {
  try {
    const categories = await Category.findAll({ order: [['name', 'ASC']] });
    res.json(categories);
  } catch (error) {
    console.error('Get Categories Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const createCategory = async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    const existing = await Category.findOne({ where: { name: name.trim() } });
    if (existing) {
      return res.status(400).json({ message: 'Category name already exists' });
    }

    const category = await Category.create({ name: name.trim(), description: description || '' });
    res.status(201).json({ message: 'Category created successfully', category });
  } catch (error) {
    console.error('Create Category Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    const category = await Category.findByPk(id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    if (name.trim() !== category.name) {
      const existing = await Category.findOne({ where: { name: name.trim() } });
      if (existing) {
        return res.status(400).json({ message: 'Category name already exists' });
      }
    }

    category.name = name.trim();
    category.description = description || '';
    await category.save();

    res.json({ message: 'Category updated successfully', category });
  } catch (error) {
    console.error('Update Category Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const linkedProducts = await Product.count({ where: { categoryId: id } });
    if (linkedProducts > 0) {
      return res.status(400).json({ message: 'Cannot delete category with assigned products' });
    }

    const category = await Category.findByPk(id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    await category.destroy();
    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Delete Category Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

module.exports = { getCategories, createCategory, updateCategory, deleteCategory };
