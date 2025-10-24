import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Chip,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Menu,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  TextField,
  Pagination,
  Alert,
  LinearProgress,
} from '@mui/material';
import {
  MoreVert,
  TrendingUp,
  TrendingDown,
  SignalCellularAlt,
  Refresh,
  FilterList,
} from '@mui/icons-material';
import { apiService } from '../services/apiService';
import { format } from 'date-fns';

interface Signal {
  id: number;
  symbol: string;
  timeframe: string;
  signalType: 'BUY' | 'SELL';
  signalStrength: 'WEAK' | 'MEDIUM' | 'STRONG';
  price: number;
  fibonacciLevel?: number;
  fibonacciRatio?: number;
  smartMoneyConfirmation: boolean;
  volumeConfirmation: boolean;
  confluenceScore: number;
  takeProfit: number;
  stopLoss: number;
  riskRewardRatio: number;
  timestamp: string;
  isActive: boolean;
  createdAt: string;
}

const Signals: React.FC = () => {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({
    symbol: '',
    timeframe: '',
    signalType: '',
    signalStrength: '',
    active: 'true',
  });
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedSignal, setSelectedSignal] = useState<Signal | null>(null);

  useEffect(() => {
    loadSignals();
  }, [page, filters]);

  const loadSignals = async () => {
    try {
      setLoading(true);
      const response = await apiService.getSignals({
        ...filters,
        page,
        limit: 20,
      });

      setSignals(response.data.data);
      setTotalPages(response.data.pagination.pages);
      setError(null);
    } catch (err) {
      setError('Failed to load signals');
      console.error('Signals error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (field: string, value: string) => {
    setFilters(prev => ({ ...prev, [field]: value }));
    setPage(1);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, signal: Signal) => {
    setAnchorEl(event.currentTarget);
    setSelectedSignal(signal);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedSignal(null);
  };

  const handleDeactivateSignal = async () => {
    if (selectedSignal) {
      try {
        await apiService.deactivateSignal(selectedSignal.id);
        loadSignals();
      } catch (err) {
        console.error('Failed to deactivate signal:', err);
      }
    }
    handleMenuClose();
  };

  const handleGenerateSignals = async () => {
    try {
      setLoading(true);
      await apiService.generateSignals({
        symbols: ['BTCUSDT', 'ETHUSDT', 'BNBUSDT'],
        timeframes: ['4h', '1d'],
      });
      loadSignals();
    } catch (err) {
      setError('Failed to generate signals');
      console.error('Generate signals error:', err);
    }
  };

  const getSignalTypeColor = (type: string) => {
    return type === 'BUY' ? 'success' : 'error';
  };

  const getSignalStrengthColor = (strength: string) => {
    switch (strength) {
      case 'STRONG': return 'success';
      case 'MEDIUM': return 'warning';
      case 'WEAK': return 'default';
      default: return 'default';
    }
  };

  const getConfluenceColor = (score: number) => {
    if (score >= 0.8) return 'success';
    if (score >= 0.6) return 'warning';
    return 'error';
  };

  if (loading && signals.length === 0) {
    return (
      <Box sx={{ width: '100%' }}>
        <LinearProgress />
        <Typography variant="h6" sx={{ mt: 2, textAlign: 'center' }}>
          Loading signals...
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">
          Trading Signals
        </Typography>
        <Button
          variant="contained"
          startIcon={<Refresh />}
          onClick={handleGenerateSignals}
          disabled={loading}
        >
          Generate Signals
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            <FilterList sx={{ mr: 1, verticalAlign: 'middle' }} />
            Filters
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                label="Symbol"
                value={filters.symbol}
                onChange={(e) => handleFilterChange('symbol', e.target.value)}
                placeholder="e.g., BTCUSDT"
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth>
                <InputLabel>Timeframe</InputLabel>
                <Select
                  value={filters.timeframe}
                  onChange={(e) => handleFilterChange('timeframe', e.target.value)}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="1h">1 Hour</MenuItem>
                  <MenuItem value="4h">4 Hours</MenuItem>
                  <MenuItem value="1d">1 Day</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth>
                <InputLabel>Signal Type</InputLabel>
                <Select
                  value={filters.signalType}
                  onChange={(e) => handleFilterChange('signalType', e.target.value)}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="BUY">Buy</MenuItem>
                  <MenuItem value="SELL">Sell</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth>
                <InputLabel>Strength</InputLabel>
                <Select
                  value={filters.signalStrength}
                  onChange={(e) => handleFilterChange('signalStrength', e.target.value)}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="STRONG">Strong</MenuItem>
                  <MenuItem value="MEDIUM">Medium</MenuItem>
                  <MenuItem value="WEAK">Weak</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Signals Table */}
      <Card>
        <CardContent>
          <TableContainer component={Paper} sx={{ backgroundColor: 'transparent' }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Symbol</TableCell>
                  <TableCell>Timeframe</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Strength</TableCell>
                  <TableCell>Price</TableCell>
                  <TableCell>Fibonacci</TableCell>
                  <TableCell>Confluence</TableCell>
                  <TableCell>Risk/Reward</TableCell>
                  <TableCell>Time</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {signals.map((signal) => (
                  <TableRow key={signal.id}>
                    <TableCell>
                      <Typography variant="body2" fontWeight="bold">
                        {signal.symbol}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={signal.timeframe} size="small" />
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={signal.signalType === 'BUY' ? <TrendingUp /> : <TrendingDown />}
                        label={signal.signalType}
                        color={getSignalTypeColor(signal.signalType)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={signal.signalStrength}
                        color={getSignalStrengthColor(signal.signalStrength)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        ${signal.price.toFixed(2)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {signal.fibonacciLevel && (
                        <Typography variant="body2">
                          ${signal.fibonacciLevel.toFixed(2)}
                          {signal.fibonacciRatio && (
                            <Chip
                              label={`${(signal.fibonacciRatio * 100).toFixed(1)}%`}
                              size="small"
                              sx={{ ml: 1 }}
                            />
                          )}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={signal.confluenceScore.toFixed(2)}
                        color={getConfluenceColor(signal.confluenceScore)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {signal.riskRewardRatio.toFixed(2)}x
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {format(new Date(signal.timestamp), 'MMM dd, HH:mm')}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <IconButton
                        onClick={(e) => handleMenuOpen(e, signal)}
                        size="small"
                      >
                        <MoreVert />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {signals.length === 0 && !loading && (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <SignalCellularAlt sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary">
                No signals found
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Try adjusting your filters or generate new signals
              </Typography>
            </Box>
          )}

          {totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
              <Pagination
                count={totalPages}
                page={page}
                onChange={(_, newPage) => setPage(newPage)}
                color="primary"
              />
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Action Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={handleDeactivateSignal}>
          Deactivate Signal
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default Signals;
