import React, { useState, useEffect } from 'react';
import api from '../api/client';
import {
  Box,
  Typography,
  Paper,
  Button,
  Alert,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
} from '@mui/material';
import {
  TableChart as ExcelIcon,
  PictureAsPdf as PdfIcon,
  CloudUpload as S3Icon,
  OpenInNew as OpenIcon,
} from '@mui/icons-material';

const REPORT_TYPES = [
  { id: 'inventory', title: 'Current Inventory Status Report', description: 'Complete catalog snapshot with SKUs, categories, quantities, and status badges.' },
  { id: 'low-stock', title: 'Low Stock Alert Report', description: 'Products currently at or below their safety replenishment thresholds.' },
  { id: 'stock-in', title: 'Stock In (Receiving) Report', description: 'Detailed log of all deliveries, receiving timestamps, counts, and staff.' },
  { id: 'stock-out', title: 'Stock Out & Waste Audit Report', description: 'Log of all outbound deductions, waste/spillage events, expired write-offs, and staff.' },
  { id: 'suppliers', title: 'Supplier Registry Report', description: 'Directory of suppliers linked to catalog products and contact info.' },
];

export default function Reports() {
  const [downloading, setDownloading] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [s3State, setS3State] = useState({ enabled: false, bucket: null, region: '', archives: [] });

  const fetchArchives = async () => {
    try {
      const res = await api.get('/api/reports/s3-archives');
      setS3State(res.data);
    } catch {
      // Ignore if S3 not configured
    }
  };

  useEffect(() => {
    fetchArchives();
  }, []);

  const handleDownload = async (type, format) => {
    const key = `${type}-${format}`;
    setDownloading(key);
    setError('');
    setSuccess('');

    try {
      const res = await api.get(`/api/reports/${format}?type=${type}`, { responseType: 'blob' });
      const blob = new Blob([res.data], {
        type: format === 'excel' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `IMS_${type}_${new Date().toISOString().slice(0, 10)}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      const s3Key = res.headers['x-s3-key'];
      setSuccess(
        s3Key
          ? `Report downloaded and archived to Amazon S3 (${s3Key}).`
          : 'Report generated and downloaded successfully.'
      );
      if (s3Key) fetchArchives();
    } catch {
      setError('Failed to generate report.');
    } finally {
      setDownloading('');
    }
  };

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" fontWeight="bold" color="#1e293b" gutterBottom>
          Reports & Cloud Archival
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Export formatted Excel spreadsheets or print-ready PDF reports. When Amazon S3 is configured, exports are automatically archived to the cloud.
        </Typography>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3, mb: 4 }}>
        {REPORT_TYPES.map((rep) => (
          <Paper key={rep.id} sx={{ p: 3, borderRadius: 3, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 2 }}>
            <Box>
              <Typography variant="h6" fontWeight="bold" color="#1e293b">{rep.title}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{rep.description}</Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1.5, pt: 1 }}>
              <Button
                variant="contained"
                color="success"
                startIcon={downloading === `${rep.id}-excel` ? <CircularProgress size={16} color="inherit" /> : <ExcelIcon />}
                disabled={Boolean(downloading)}
                onClick={() => handleDownload(rep.id, 'excel')}
                sx={{ textTransform: 'none', fontWeight: 'bold' }}
              >
                Download Excel
              </Button>
              <Button
                variant="contained"
                color="error"
                startIcon={downloading === `${rep.id}-pdf` ? <CircularProgress size={16} color="inherit" /> : <PdfIcon />}
                disabled={Boolean(downloading)}
                onClick={() => handleDownload(rep.id, 'pdf')}
                sx={{ textTransform: 'none', fontWeight: 'bold' }}
              >
                Download PDF
              </Button>
            </Box>
          </Paper>
        ))}
      </Box>

      {/* Amazon S3 Cloud Archive Section */}
      <Paper sx={{ p: 3, borderRadius: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <S3Icon color="primary" />
            <Typography variant="h6" fontWeight="bold" color="#1e293b">Amazon S3 Report Archives</Typography>
          </Box>
          <Chip
            label={s3State.enabled ? `S3 Connected: ${s3State.bucket} (${s3State.region})` : 'S3 Not Configured (Local Mode)'}
            color={s3State.enabled ? 'success' : 'default'}
            size="small"
            variant="outlined"
          />
        </Box>

        {!s3State.enabled ? (
          <Typography variant="body2" color="text.secondary">
            Set <code>AWS_S3_BUCKET</code> and attach an AWS IAM role (or credentials) to your backend to enable automatic cloud report archival and pre-signed S3 links.
          </Typography>
        ) : s3State.archives.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No archived reports in S3 yet. Download any report above to upload it automatically.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 'bold' }}>File</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Last Modified</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }} align="right">Size</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }} align="right">Pre-Signed Link</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {s3State.archives.map((item) => (
                  <TableRow key={item.key} hover>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{item.filename}</TableCell>
                    <TableCell>{new Date(item.lastModified).toLocaleString()}</TableCell>
                    <TableCell align="right">{(item.sizeBytes / 1024).toFixed(1)} KB</TableCell>
                    <TableCell align="right">
                      <Button size="small" href={item.downloadUrl} target="_blank" rel="noreferrer" endIcon={<OpenIcon fontSize="small" />}>
                        Download from S3
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </Box>
  );
}
