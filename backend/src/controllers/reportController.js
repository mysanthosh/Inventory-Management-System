const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit-table');
const { Op } = require('sequelize');
const { Product, Category, Supplier, StockTransaction, User, sequelize } = require('../models');
const { isS3Enabled, uploadReportToS3, listArchivedReports, s3Bucket, awsRegion } = require('../utils/s3Storage');

async function getReportDataset(type) {
  switch (type) {
    case 'inventory': {
      const products = await Product.findAll({
        include: [{ model: Category, attributes: ['name'] }],
        order: [['name', 'ASC']],
      });
      return {
        title: 'Current Inventory Status Report',
        headers: ['SKU', 'Product Name', 'Category', 'Quantity', 'Low Threshold', 'Status'],
        rows: products.map((p) => [
          p.sku,
          p.name,
          p.Category ? p.Category.name : 'Uncategorized',
          p.quantity,
          p.lowStockThreshold,
          p.quantity === 0 ? 'Out of Stock' : p.quantity <= p.lowStockThreshold ? 'Low Stock' : 'In Stock',
        ]),
      };
    }
    case 'low-stock': {
      const products = await Product.findAll({
        where: { quantity: { [Op.lte]: sequelize.col('Product.lowStockThreshold') } },
        include: [{ model: Category, attributes: ['name'] }],
        order: [['quantity', 'ASC']],
      });
      return {
        title: 'Low Stock Alert Report',
        headers: ['SKU', 'Product Name', 'Category', 'Current Qty', 'Threshold'],
        rows: products.map((p) => [
          p.sku,
          p.name,
          p.Category ? p.Category.name : 'Uncategorized',
          p.quantity,
          p.lowStockThreshold,
        ]),
      };
    }
    case 'stock-in':
    case 'stock-out': {
      const txType = type === 'stock-in' ? 'IN' : 'OUT';
      const txs = await StockTransaction.findAll({
        where: { type: txType },
        include: [
          { model: Product, attributes: ['sku', 'name'] },
          { model: User, attributes: ['name'] },
        ],
        order: [['createdAt', 'DESC']],
        limit: 200,
      });
      return {
        title: txType === 'IN' ? 'Stock In (Receiving) Report' : 'Stock Out (Deductions & Waste) Report',
        headers: ['Date', 'SKU', 'Product', 'Quantity', 'Handled By', 'Reason / Notes'],
        rows: txs.map((t) => [
          new Date(t.createdAt).toLocaleString(),
          t.Product ? t.Product.sku : 'N/A',
          t.Product ? t.Product.name : 'Unknown',
          t.quantity,
          t.User ? t.User.name : 'System',
          t.notes || '',
        ]),
      };
    }
    case 'suppliers': {
      const suppliers = await Supplier.findAll({
        include: [{ model: Product, attributes: ['name', 'quantity'], through: { attributes: [] } }],
        order: [['name', 'ASC']],
      });
      return {
        title: 'Supplier Registry & Linked Products Report',
        headers: ['Supplier Name', 'Contact Person', 'Email', 'Phone', 'Linked Products'],
        rows: suppliers.map((s) => [
          s.name,
          s.contactPerson || 'N/A',
          s.email || 'N/A',
          s.phone || 'N/A',
          s.Products ? s.Products.length : 0,
        ]),
      };
    }
    default:
      return null;
  }
}

const exportExcel = async (req, res) => {
  try {
    const type = req.query.type || 'inventory';
    const dataset = await getReportDataset(type);
    if (!dataset) {
      return res.status(400).json({ message: 'Invalid report type' });
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Report');

    sheet.addRow([`Inventory Management System - ${dataset.title}`]);
    sheet.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF0284C7' } };
    sheet.addRow([`Generated: ${new Date().toLocaleString()}`]);
    sheet.addRow([]);

    const headerRow = sheet.addRow(dataset.headers);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    });

    dataset.rows.forEach((r) => sheet.addRow(r));
    sheet.columns.forEach((col) => {
      col.width = 22;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `IMS_${type}_${Date.now()}.xlsx`;

    // Archive to Amazon S3 if AWS_S3_BUCKET is configured
    let s3Result = null;
    try {
      s3Result = await uploadReportToS3({
        buffer: Buffer.from(buffer),
        filename,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        reportType: type,
      });
    } catch (s3Err) {
      console.error('S3 archive warning (Excel):', s3Err.message);
    }

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    if (s3Result) {
      res.setHeader('X-S3-Key', s3Result.key);
      res.setHeader('Access-Control-Expose-Headers', 'X-S3-Key');
    }
    res.send(Buffer.from(buffer));
  } catch (error) {
    console.error('Export Excel Error:', error);
    res.status(500).json({ message: 'Failed to generate Excel report' });
  }
};

const exportPdf = async (req, res) => {
  try {
    const type = req.query.type || 'inventory';
    const dataset = await getReportDataset(type);
    if (!dataset) {
      return res.status(400).json({ message: 'Invalid report type' });
    }

    const doc = new PDFDocument({ margin: 30, size: 'A4' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));

    const pdfDone = new Promise((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    doc.fontSize(18).fillColor('#0284c7').text('Inventory Management System', { align: 'center' });
    doc.fontSize(13).fillColor('#1e293b').text(dataset.title, { align: 'center' });
    doc.fontSize(9).fillColor('#64748b').text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
    doc.moveDown(1.5);

    await doc.table({
      headers: dataset.headers,
      rows: dataset.rows.map((r) => r.map((v) => String(v ?? ''))),
    });

    doc.end();
    const buffer = await pdfDone;
    const filename = `IMS_${type}_${Date.now()}.pdf`;

    let s3Result = null;
    try {
      s3Result = await uploadReportToS3({
        buffer,
        filename,
        contentType: 'application/pdf',
        reportType: type,
      });
    } catch (s3Err) {
      console.error('S3 archive warning (PDF):', s3Err.message);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    if (s3Result) {
      res.setHeader('X-S3-Key', s3Result.key);
      res.setHeader('Access-Control-Expose-Headers', 'X-S3-Key');
    }
    res.send(buffer);
  } catch (error) {
    console.error('Export PDF Error:', error);
    res.status(500).json({ message: 'Failed to generate PDF report' });
  }
};

const getS3Archives = async (req, res) => {
  try {
    if (!isS3Enabled()) {
      return res.json({ enabled: false, bucket: null, region: awsRegion, archives: [] });
    }
    const archives = await listArchivedReports(20);
    res.json({ enabled: true, bucket: s3Bucket, region: awsRegion, archives });
  } catch (error) {
    console.error('List S3 Archives Error:', error);
    res.status(500).json({ message: 'Failed to fetch S3 report archives' });
  }
};

module.exports = { exportExcel, exportPdf, getS3Archives };
