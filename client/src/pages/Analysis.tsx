import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Chip,
  Alert,
  LinearProgress,
  Tabs,
  Tab,
  Paper,
} from '@mui/material';
import {
  PlayArrow,
  Refresh,
  Analytics,
  TrendingUp,
  Assessment,
} from '@mui/icons-material';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { apiService } from '../services/apiService';

interface AnalysisParams {
  symbols: string[];
  timeframes: string[];
  lookbackPeriod: number;
}

interface FibonacciAnalysis {
  symbol: string;
  timeframe: string;
  high: number;
  low: number;
  currentPrice: number;
  levels: {
    level_236: number;
    level_382: number;
    level_500: number;
    level_618: number;
    level_786: number;
  };
  nearestLevel: {
    ratio: number;
    price: number;
    distance: number;
    distancePercent: number;
  };
  levelStrength: {
    strength: string;
    distance: number;
    distancePercent: number;
    isNearLevel: boolean;
  };
  analysis: {
    supportLevels: any[];
    resistanceLevels: any[];
    keyLevels: any[];
    tradingZones: any[];
  };
}

interface SmartMoneyAnalysis {
  symbol: string;
  timeframe: string;
  currentPrice: number;
  smartMoneyPrice: number;
  priceAboveSmartMoney: boolean;
  volumeAnalysis: {
    currentVolume: number;
    sma20: number;
    sma50: number;
    volumeRatio: number;
    isAboveThreshold: boolean;
    isSignificant: boolean;
  };
  takerAnalysis: {
    currentTakerBuyRatio: number;
    avgTakerBuyRatio: number;
    isBuyingPressure: boolean;
    isStrongBuying: boolean;
  };
  accumulationAnalysis: {
    accumulationScore: number;
    distributionScore: number;
    isAccumulating: boolean;
    isDistributing: boolean;
    phase: string;
  };
  smartMoneyActivity: {
    activity: string;
    score: number;
    confidence: number;
  };
  confluence: number;
}

const Analysis: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysisParams, setAnalysisParams] = useState<AnalysisParams>({
    symbols: ['BTCUSDT', 'ETHUSDT'],
    timeframes: ['4h'],
    lookbackPeriod: 100,
  });
  const [fibonacciResults, setFibonacciResults] = useState<FibonacciAnalysis[]>([]);
  const [smartMoneyResults, setSmartMoneyResults] = useState<SmartMoneyAnalysis[]>([]);
  const [completeResults, setCompleteResults] = useState<any[]>([]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const runFibonacciAnalysis = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.runFibonacciAnalysis(analysisParams);
      setFibonacciResults(response.data.data);
    } catch (err) {
      setError('Failed to run Fibonacci analysis');
      console.error('Fibonacci analysis error:', err);
    } finally {
      setLoading(false);
    }
  };

  const runSmartMoneyAnalysis = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.runSmartMoneyAnalysis(analysisParams);
      setSmartMoneyResults(response.data.data);
    } catch (err) {
      setError('Failed to run Smart Money analysis');
      console.error('Smart Money analysis error:', err);
    } finally {
      setLoading(false);
    }
  };

  const runCompleteAnalysis = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.runCompleteAnalysis(analysisParams);
      setCompleteResults(response.data.data);
    } catch (err) {
      setError('Failed to run complete analysis');
      console.error('Complete analysis error:', err);
    } finally {
      setLoading(false);
    }
  };

  const getActivityColor = (activity: string) => {
    switch (activity) {
      case 'STRONG_ACCUMULATION': return 'success';
      case 'ACCUMULATION': return 'info';
      case 'DISTRIBUTION': return 'error';
      case 'WEAK': return 'default';
      default: return 'default';
    }
  };

  const getStrengthColor = (strength: string) => {
    switch (strength) {
      case 'VERY_STRONG': return 'success';
      case 'STRONG': return 'info';
      case 'MEDIUM': return 'warning';
      case 'WEAK': return 'default';
      default: return 'default';
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Technical Analysis
      </Typography>

      {/* Analysis Parameters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Analysis Parameters
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                label="Symbols"
                value={analysisParams.symbols.join(', ')}
                onChange={(e) => setAnalysisParams(prev => ({
                  ...prev,
                  symbols: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                }))}
                placeholder="BTCUSDT, ETHUSDT, BNBUSDT"
                helperText="Comma-separated list"
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth>
                <InputLabel>Timeframes</InputLabel>
                <Select
                  multiple
                  value={analysisParams.timeframes}
                  onChange={(e) => setAnalysisParams(prev => ({
                    ...prev,
                    timeframes: e.target.value as string[]
                  }))}
                >
                  <MenuItem value="1h">1 Hour</MenuItem>
                  <MenuItem value="4h">4 Hours</MenuItem>
                  <MenuItem value="1d">1 Day</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                label="Lookback Period"
                type="number"
                value={analysisParams.lookbackPeriod}
                onChange={(e) => setAnalysisParams(prev => ({
                  ...prev,
                  lookbackPeriod: parseInt(e.target.value) || 100
                }))}
                inputProps={{ min: 50, max: 1000 }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={{ display: 'flex', gap: 1, height: '100%', alignItems: 'center' }}>
                <Button
                  variant="contained"
                  startIcon={<PlayArrow />}
                  onClick={runCompleteAnalysis}
                  disabled={loading}
                  fullWidth
                >
                  Run Complete
                </Button>
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Analysis Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs value={activeTab} onChange={handleTabChange}>
          <Tab label="Fibonacci Analysis" icon={<TrendingUp />} />
          <Tab label="Smart Money Analysis" icon={<Analytics />} />
          <Tab label="Complete Analysis" icon={<Assessment />} />
        </Tabs>
      </Paper>

      {loading && (
        <Box sx={{ width: '100%', mb: 3 }}>
          <LinearProgress />
          <Typography variant="body2" sx={{ mt: 1, textAlign: 'center' }}>
            Running analysis...
          </Typography>
        </Box>
      )}

      {/* Fibonacci Analysis Tab */}
      {activeTab === 0 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h6">Fibonacci Analysis Results</Typography>
            <Button
              variant="outlined"
              startIcon={<Refresh />}
              onClick={runFibonacciAnalysis}
              disabled={loading}
            >
              Run Fibonacci
            </Button>
          </Box>

          {fibonacciResults.length > 0 ? (
            <Grid container spacing={3}>
              {fibonacciResults.map((result, index) => (
                <Grid item xs={12} md={6} key={index}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        {result.symbol} - {result.timeframe}
                      </Typography>
                      
                      <Grid container spacing={2} sx={{ mb: 2 }}>
                        <Grid item xs={6}>
                          <Typography variant="body2" color="text.secondary">
                            Current Price
                          </Typography>
                          <Typography variant="h6">
                            ${result.currentPrice.toFixed(2)}
                          </Typography>
                        </Grid>
                        <Grid item xs={6}>
                          <Typography variant="body2" color="text.secondary">
                            Range
                          </Typography>
                          <Typography variant="body2">
                            ${result.low.toFixed(2)} - ${result.high.toFixed(2)}
                          </Typography>
                        </Grid>
                      </Grid>

                      <Typography variant="subtitle2" gutterBottom>
                        Fibonacci Levels
                      </Typography>
                      <Grid container spacing={1}>
                        {Object.entries(result.levels).map(([key, value]) => (
                          <Grid item xs={6} key={key}>
                            <Chip
                              label={`${key.replace('level_', '')}: $${value.toFixed(2)}`}
                              size="small"
                              color={result.nearestLevel.ratio === parseFloat(key.replace('level_', '')) / 1000 ? 'primary' : 'default'}
                            />
                          </Grid>
                        ))}
                      </Grid>

                      <Box sx={{ mt: 2 }}>
                        <Typography variant="subtitle2" gutterBottom>
                          Nearest Level
                        </Typography>
                        <Chip
                          label={`${(result.nearestLevel.ratio * 100).toFixed(1)}% - $${result.nearestLevel.price.toFixed(2)}`}
                          color={getStrengthColor(result.levelStrength.strength)}
                        />
                        <Typography variant="body2" sx={{ mt: 1 }}>
                          Distance: {result.levelStrength.distancePercent.toFixed(2)}%
                        </Typography>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          ) : (
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 4 }}>
                <TrendingUp sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                <Typography variant="h6" color="text.secondary">
                  No Fibonacci analysis results
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Run the analysis to see Fibonacci levels and support/resistance
                </Typography>
              </CardContent>
            </Card>
          )}
        </Box>
      )}

      {/* Smart Money Analysis Tab */}
      {activeTab === 1 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h6">Smart Money Analysis Results</Typography>
            <Button
              variant="outlined"
              startIcon={<Refresh />}
              onClick={runSmartMoneyAnalysis}
              disabled={loading}
            >
              Run Smart Money
            </Button>
          </Box>

          {smartMoneyResults.length > 0 ? (
            <Grid container spacing={3}>
              {smartMoneyResults.map((result, index) => (
                <Grid item xs={12} md={6} key={index}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        {result.symbol} - {result.timeframe}
                      </Typography>

                      <Grid container spacing={2} sx={{ mb: 2 }}>
                        <Grid item xs={6}>
                          <Typography variant="body2" color="text.secondary">
                            Current Price
                          </Typography>
                          <Typography variant="h6">
                            ${result.currentPrice.toFixed(2)}
                          </Typography>
                        </Grid>
                        <Grid item xs={6}>
                          <Typography variant="body2" color="text.secondary">
                            Smart Money Price
                          </Typography>
                          <Typography variant="h6">
                            ${result.smartMoneyPrice.toFixed(2)}
                          </Typography>
                        </Grid>
                      </Grid>

                      <Box sx={{ mb: 2 }}>
                        <Typography variant="subtitle2" gutterBottom>
                          Activity
                        </Typography>
                        <Chip
                          label={result.smartMoneyActivity.activity}
                          color={getActivityColor(result.smartMoneyActivity.activity)}
                        />
                        <Typography variant="body2" sx={{ mt: 1 }}>
                          Confidence: {(result.smartMoneyActivity.confidence * 100).toFixed(1)}%
                        </Typography>
                      </Box>

                      <Box sx={{ mb: 2 }}>
                        <Typography variant="subtitle2" gutterBottom>
                          Volume Analysis
                        </Typography>
                        <Typography variant="body2">
                          Ratio: {result.volumeAnalysis.volumeRatio.toFixed(2)}x
                        </Typography>
                        <Chip
                          label={result.volumeAnalysis.isAboveThreshold ? 'Above Threshold' : 'Below Threshold'}
                          color={result.volumeAnalysis.isAboveThreshold ? 'success' : 'default'}
                          size="small"
                        />
                      </Box>

                      <Box sx={{ mb: 2 }}>
                        <Typography variant="subtitle2" gutterBottom>
                          Accumulation
                        </Typography>
                        <Typography variant="body2">
                          Score: {result.accumulationAnalysis.accumulationScore.toFixed(2)}
                        </Typography>
                        <Chip
                          label={result.accumulationAnalysis.phase}
                          color={result.accumulationAnalysis.isAccumulating ? 'success' : 'error'}
                          size="small"
                        />
                      </Box>

                      <Box>
                        <Typography variant="subtitle2" gutterBottom>
                          Confluence
                        </Typography>
                        <Chip
                          label={result.confluence.toFixed(2)}
                          color={result.confluence > 0.7 ? 'success' : result.confluence > 0.5 ? 'warning' : 'error'}
                        />
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          ) : (
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 4 }}>
                <Analytics sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                <Typography variant="h6" color="text.secondary">
                  No Smart Money analysis results
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Run the analysis to see Smart Money activity and volume patterns
                </Typography>
              </CardContent>
            </Card>
          )}
        </Box>
      )}

      {/* Complete Analysis Tab */}
      {activeTab === 2 && (
        <Box>
          <Typography variant="h6" gutterBottom>
            Complete Analysis Results
          </Typography>

          {completeResults.length > 0 ? (
            <Grid container spacing={3}>
              {completeResults.map((result, index) => (
                <Grid item xs={12} key={index}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        {result.symbol} - {result.timeframe}
                      </Typography>
                      
                      {result.error ? (
                        <Alert severity="error">
                          {result.error}
                        </Alert>
                      ) : (
                        <Grid container spacing={2}>
                          <Grid item xs={12} md={6}>
                            <Typography variant="subtitle1" gutterBottom>
                              Fibonacci Analysis
                            </Typography>
                            <Typography variant="body2">
                              Current Price: ${result.fibonacci?.currentPrice?.toFixed(2)}
                            </Typography>
                            <Typography variant="body2">
                              Nearest Level: {result.fibonacci?.nearestLevel?.ratio ? `${(result.fibonacci.nearestLevel.ratio * 100).toFixed(1)}%` : 'N/A'}
                            </Typography>
                          </Grid>
                          <Grid item xs={12} md={6}>
                            <Typography variant="subtitle1" gutterBottom>
                              Smart Money Analysis
                            </Typography>
                            <Typography variant="body2">
                              Activity: {result.smartMoney?.smartMoneyActivity?.activity}
                            </Typography>
                            <Typography variant="body2">
                              Confluence: {result.smartMoney?.confluence?.toFixed(2)}
                            </Typography>
                          </Grid>
                          <Grid item xs={12}>
                            <Typography variant="subtitle1" gutterBottom>
                              Generated Signals: {result.signals?.length || 0}
                            </Typography>
                            {result.signals?.map((signal: any, signalIndex: number) => (
                              <Chip
                                key={signalIndex}
                                label={`${signal.signalType} - ${signal.signalStrength}`}
                                color={signal.signalType === 'BUY' ? 'success' : 'error'}
                                size="small"
                                sx={{ mr: 1, mb: 1 }}
                              />
                            ))}
                          </Grid>
                        </Grid>
                      )}
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          ) : (
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 4 }}>
                <Assessment sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                <Typography variant="h6" color="text.secondary">
                  No complete analysis results
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Run the complete analysis to see Fibonacci, Smart Money, and signal generation
                </Typography>
              </CardContent>
            </Card>
          )}
        </Box>
      )}
    </Box>
  );
};

export default Analysis;
