import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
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
  TextField,
  Pagination,
  Alert,
  LinearProgress,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  MoreVert,
  Add,
  Sync,
  TrendingUp,
  TrendingDown,
  Refresh,
  Edit,
  Delete,
} from '@mui/icons-material';
import { apiService } from '../services/apiService';

interface Symbol {
  id: number;
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface SymbolPrice {
  symbol: string;
  price: number;
  bid: number;
  ask: number;
  high: number;
  low: number;
  volume: number;
  change: number;
  percentage: number;
  timestamp: string;
}

const Symbols: React.FC = () => {
  const [symbols, setSymbols] = useState<Symbol[]>([]);
  const [prices, setPrices] = useState<Map<string, SymbolPrice>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedSymbol, setSelectedSymbol] = useState<Symbol | null>(null);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newSymbol, setNewSymbol] = useState({
    symbol: '',
    baseAsset: '',
    quoteAsset: 'USDT',
  });

  useEffect(() => {
    loadSymbols();
  }, [page, searchTerm]);

  useEffect(() => {
    // Load prices for active symbols
    if (symbols.length > 0) {
      loadPrices();
    }
  }, [symbols]);

  const loadSymbols = async () => {
    try {
      setLoading(true);
      const response = await apiService.getSymbols({
        page,
        limit: 20,
        active: 'all',
      });

      setSymbols(response.data.data);
      setTotalPages(response.data.pagination.pages);
      setError(null);
    } catch (err) {
      setError('Failed to load symbols');
      console.error('Symbols error:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadPrices = async () => {
    const activeSymbols = symbols.filter(s => s.isActive);
    const pricePromises = activeSymbols.map(async (symbol) => {
      try {
        const response = await apiService.getSymbolPrice(symbol.symbol);
        return { symbol: symbol.symbol, price: response.data.data };
      } catch (err) {
        console.error(`Failed to load price for ${symbol.symbol}:`, err);
        return null;
      }
    });

    const priceResults = await Promise.all(pricePromises);
    const priceMap = new Map<string, SymbolPrice>();
    
    priceResults.forEach(result => {
      if (result) {
        priceMap.set(result.symbol, result.price);
      }
    });

    setPrices(priceMap);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, symbol: Symbol) => {
    setAnchorEl(event.currentTarget);
    setSelectedSymbol(symbol);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedSymbol(null);
  };

  const handleToggleActive = async () => {
    if (selectedSymbol) {
      try {
        await apiService.updateSymbol(selectedSymbol.symbol, {
          isActive: !selectedSymbol.isActive,
        });
        loadSymbols();
      } catch (err) {
        console.error('Failed to update symbol:', err);
      }
    }
    handleMenuClose();
  };

  const handleDeleteSymbol = async () => {
    if (selectedSymbol) {
      try {
        await apiService.deleteSymbol(selectedSymbol.symbol);
        loadSymbols();
      } catch (err) {
        console.error('Failed to delete symbol:', err);
      }
    }
    handleMenuClose();
  };

  const handleAddSymbol = async () => {
    try {
      await apiService.addSymbol(newSymbol);
      setAddDialogOpen(false);
      setNewSymbol({ symbol: '', baseAsset: '', quoteAsset: 'USDT' });
      loadSymbols();
    } catch (err) {
      console.error('Failed to add symbol:', err);
    }
  };

  const handleSyncSymbols = async () => {
    try {
      setLoading(true);
      await apiService.syncSymbols();
      loadSymbols();
    } catch (err) {
      setError('Failed to sync symbols');
      console.error('Sync symbols error:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredSymbols = symbols.filter(symbol =>
    symbol.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
    symbol.baseAsset.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getChangeColor = (change: number) => {
    return change >= 0 ? 'success' : 'error';
  };

  const getChangeIcon = (change: number) => {
    return change >= 0 ? <TrendingUp /> : <TrendingDown />;
  };

  if (loading && symbols.length === 0) {
    return (
      <Box sx={{ width: '100%' }}>
        <LinearProgress />
        <Typography variant="h6" sx={{ mt: 2, textAlign: 'center' }}>
          Loading symbols...
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">
          Trading Symbols
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            startIcon={<Sync />}
            onClick={handleSyncSymbols}
            disabled={loading}
          >
            Sync from Binance
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setAddDialogOpen(true)}
          >
            Add Symbol
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Search */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <TextField
            fullWidth
            label="Search symbols"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by symbol or base asset..."
            InputProps={{
              startAdornment: <Refresh sx={{ mr: 1, color: 'text.secondary' }} />,
            }}
          />
        </CardContent>
      </Card>

      {/* Symbols Table */}
      <Card>
        <CardContent>
          <TableContainer component={Paper} sx={{ backgroundColor: 'transparent' }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Symbol</TableCell>
                  <TableCell>Base Asset</TableCell>
                  <TableCell>Quote Asset</TableCell>
                  <TableCell>Current Price</TableCell>
                  <TableCell>24h Change</TableCell>
                  <TableCell>Volume</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredSymbols.map((symbol) => {
                  const price = prices.get(symbol.symbol);
                  return (
                    <TableRow key={symbol.id}>
                      <TableCell>
                        <Typography variant="body2" fontWeight="bold">
                          {symbol.symbol}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {symbol.baseAsset}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {symbol.quoteAsset}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {price ? (
                          <Typography variant="body2" fontWeight="bold">
                            ${price.price.toFixed(2)}
                          </Typography>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            Loading...
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        {price ? (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            {getChangeIcon(price.change)}
                            <Typography
                              variant="body2"
                              color={getChangeColor(price.change)}
                              fontWeight="bold"
                            >
                              {price.percentage.toFixed(2)}%
                            </Typography>
                          </Box>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            -
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        {price ? (
                          <Typography variant="body2">
                            {price.volume.toLocaleString()}
                          </Typography>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            -
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={symbol.isActive ? 'Active' : 'Inactive'}
                          color={symbol.isActive ? 'success' : 'default'}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <IconButton
                          onClick={(e) => handleMenuOpen(e, symbol)}
                          size="small"
                        >
                          <MoreVert />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {filteredSymbols.length === 0 && !loading && (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <TrendingUp sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary">
                No symbols found
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Try adjusting your search or sync symbols from Binance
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
        <MenuItem onClick={handleToggleActive}>
          {selectedSymbol?.isActive ? 'Deactivate' : 'Activate'}
        </MenuItem>
        <MenuItem onClick={handleDeleteSymbol} sx={{ color: 'error.main' }}>
          Delete
        </MenuItem>
      </Menu>

      {/* Add Symbol Dialog */}
      <Dialog open={addDialogOpen} onClose={() => setAddDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add New Symbol</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Symbol"
                value={newSymbol.symbol}
                onChange={(e) => setNewSymbol(prev => ({ ...prev, symbol: e.target.value.toUpperCase() }))}
                placeholder="e.g., BTCUSDT"
                helperText="Symbol must end with USDT"
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Base Asset"
                value={newSymbol.baseAsset}
                onChange={(e) => setNewSymbol(prev => ({ ...prev, baseAsset: e.target.value.toUpperCase() }))}
                placeholder="e.g., BTC"
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Quote Asset"
                value={newSymbol.quoteAsset}
                onChange={(e) => setNewSymbol(prev => ({ ...prev, quoteAsset: e.target.value.toUpperCase() }))}
                placeholder="e.g., USDT"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleAddSymbol} variant="contained">
            Add Symbol
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Symbols;
