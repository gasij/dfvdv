import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  TextField,
  Button,
  Switch,
  FormControlLabel,
  Divider,
  Alert,
  LinearProgress,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
} from '@mui/material';
import {
  Save,
  Refresh,
  Settings as SettingsIcon,
  Info,
  Warning,
  CheckCircle,
} from '@mui/icons-material';

const Settings: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [settings, setSettings] = useState({
    // Analysis Settings
    maxSymbols: 50,
    updateIntervalMinutes: 5,
    historicalCandles: 500,
    lookbackPeriod: 100,
    
    // Smart Money Settings
    volumeThreshold: 1.5,
    buySellRatio: 1.2,
    accumulationPeriod: 20,
    
    // Signal Settings
    minConfluence: 0.6,
    strongConfluence: 0.8,
    riskRewardRatio: 2.0,
    maxStopLoss: 0.05,
    signalExpiryHours: 24,
    
    // Risk Management
    maxPositionSize: 0.1,
    stopLossPercentage: 0.02,
    takeProfitMultiplier: 2.0,
    
    // System Settings
    enableAutoAnalysis: true,
    enableSignalGeneration: true,
    enableNotifications: true,
    logLevel: 'info',
  });

  const [systemInfo, setSystemInfo] = useState({
    version: '1.0.0',
    uptime: '0h 0m',
    memoryUsage: '0 MB',
    databaseStatus: 'Unknown',
    binanceStatus: 'Unknown',
  });

  useEffect(() => {
    loadSettings();
    loadSystemInfo();
  }, []);

  const loadSettings = async () => {
    try {
      // In a real app, this would load from the backend
      // For now, we'll use the default settings
      setLoading(false);
    } catch (err) {
      setError('Failed to load settings');
      console.error('Settings error:', err);
    }
  };

  const loadSystemInfo = async () => {
    try {
      // Mock system info - in a real app, this would come from the backend
      setSystemInfo({
        version: '1.0.0',
        uptime: '2h 15m',
        memoryUsage: '245 MB',
        databaseStatus: 'Connected',
        binanceStatus: 'Connected',
      });
    } catch (err) {
      console.error('System info error:', err);
    }
  };

  const handleSettingChange = (key: string, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleSaveSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // In a real app, this would save to the backend
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call
      
      setSuccess('Settings saved successfully');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError('Failed to save settings');
      console.error('Save settings error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleResetSettings = () => {
    if (window.confirm('Are you sure you want to reset all settings to default values?')) {
      setSettings({
        maxSymbols: 50,
        updateIntervalMinutes: 5,
        historicalCandles: 500,
        lookbackPeriod: 100,
        volumeThreshold: 1.5,
        buySellRatio: 1.2,
        accumulationPeriod: 20,
        minConfluence: 0.6,
        strongConfluence: 0.8,
        riskRewardRatio: 2.0,
        maxStopLoss: 0.05,
        signalExpiryHours: 24,
        maxPositionSize: 0.1,
        stopLossPercentage: 0.02,
        takeProfitMultiplier: 2.0,
        enableAutoAnalysis: true,
        enableSignalGeneration: true,
        enableNotifications: true,
        logLevel: 'info',
      });
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Connected': return <CheckCircle color="success" />;
      case 'Disconnected': return <Warning color="error" />;
      default: return <Info color="info" />;
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Settings
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 3 }}>
          {success}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* System Information */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                <SettingsIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
                System Information
              </Typography>
              <List dense>
                <ListItem>
                  <ListItemText primary="Version" secondary={systemInfo.version} />
                </ListItem>
                <ListItem>
                  <ListItemText primary="Uptime" secondary={systemInfo.uptime} />
                </ListItem>
                <ListItem>
                  <ListItemText primary="Memory Usage" secondary={systemInfo.memoryUsage} />
                </ListItem>
                <ListItem>
                  <ListItemText primary="Database" secondary={systemInfo.databaseStatus} />
                  <ListItemSecondaryAction>
                    {getStatusIcon(systemInfo.databaseStatus)}
                  </ListItemSecondaryAction>
                </ListItem>
                <ListItem>
                  <ListItemText primary="Binance API" secondary={systemInfo.binanceStatus} />
                  <ListItemSecondaryAction>
                    {getStatusIcon(systemInfo.binanceStatus)}
                  </ListItemSecondaryAction>
                </ListItem>
              </List>
              <Button
                variant="outlined"
                startIcon={<Refresh />}
                onClick={loadSystemInfo}
                sx={{ mt: 2 }}
              >
                Refresh
              </Button>
            </CardContent>
          </Card>
        </Grid>

        {/* Analysis Settings */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Analysis Settings
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Max Symbols"
                    type="number"
                    value={settings.maxSymbols}
                    onChange={(e) => handleSettingChange('maxSymbols', parseInt(e.target.value))}
                    inputProps={{ min: 1, max: 100 }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Update Interval (minutes)"
                    type="number"
                    value={settings.updateIntervalMinutes}
                    onChange={(e) => handleSettingChange('updateIntervalMinutes', parseInt(e.target.value))}
                    inputProps={{ min: 1, max: 60 }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Historical Candles"
                    type="number"
                    value={settings.historicalCandles}
                    onChange={(e) => handleSettingChange('historicalCandles', parseInt(e.target.value))}
                    inputProps={{ min: 100, max: 2000 }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Lookback Period"
                    type="number"
                    value={settings.lookbackPeriod}
                    onChange={(e) => handleSettingChange('lookbackPeriod', parseInt(e.target.value))}
                    inputProps={{ min: 50, max: 1000 }}
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Smart Money Settings */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Smart Money Settings
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Volume Threshold"
                    type="number"
                    value={settings.volumeThreshold}
                    onChange={(e) => handleSettingChange('volumeThreshold', parseFloat(e.target.value))}
                    inputProps={{ min: 1.0, max: 5.0, step: 0.1 }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Buy/Sell Ratio"
                    type="number"
                    value={settings.buySellRatio}
                    onChange={(e) => handleSettingChange('buySellRatio', parseFloat(e.target.value))}
                    inputProps={{ min: 1.0, max: 3.0, step: 0.1 }}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Accumulation Period"
                    type="number"
                    value={settings.accumulationPeriod}
                    onChange={(e) => handleSettingChange('accumulationPeriod', parseInt(e.target.value))}
                    inputProps={{ min: 10, max: 100 }}
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Signal Settings */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Signal Settings
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Min Confluence"
                    type="number"
                    value={settings.minConfluence}
                    onChange={(e) => handleSettingChange('minConfluence', parseFloat(e.target.value))}
                    inputProps={{ min: 0.1, max: 1.0, step: 0.1 }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Strong Confluence"
                    type="number"
                    value={settings.strongConfluence}
                    onChange={(e) => handleSettingChange('strongConfluence', parseFloat(e.target.value))}
                    inputProps={{ min: 0.1, max: 1.0, step: 0.1 }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Risk/Reward Ratio"
                    type="number"
                    value={settings.riskRewardRatio}
                    onChange={(e) => handleSettingChange('riskRewardRatio', parseFloat(e.target.value))}
                    inputProps={{ min: 1.0, max: 5.0, step: 0.1 }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Max Stop Loss (%)"
                    type="number"
                    value={settings.maxStopLoss * 100}
                    onChange={(e) => handleSettingChange('maxStopLoss', parseFloat(e.target.value) / 100)}
                    inputProps={{ min: 0.1, max: 10.0, step: 0.01 }}
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Risk Management */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Risk Management
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Max Position Size"
                    type="number"
                    value={settings.maxPositionSize * 100}
                    onChange={(e) => handleSettingChange('maxPositionSize', parseFloat(e.target.value) / 100)}
                    inputProps={{ min: 0.1, max: 100.0, step: 0.01 }}
                    helperText="Percentage of portfolio"
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Stop Loss (%)"
                    type="number"
                    value={settings.stopLossPercentage * 100}
                    onChange={(e) => handleSettingChange('stopLossPercentage', parseFloat(e.target.value) / 100)}
                    inputProps={{ min: 0.1, max: 10.0, step: 0.01 }}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Take Profit Multiplier"
                    type="number"
                    value={settings.takeProfitMultiplier}
                    onChange={(e) => handleSettingChange('takeProfitMultiplier', parseFloat(e.target.value))}
                    inputProps={{ min: 1.0, max: 10.0, step: 0.1 }}
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* System Settings */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                System Settings
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={settings.enableAutoAnalysis}
                        onChange={(e) => handleSettingChange('enableAutoAnalysis', e.target.checked)}
                      />
                    }
                    label="Enable Auto Analysis"
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={settings.enableSignalGeneration}
                        onChange={(e) => handleSettingChange('enableSignalGeneration', e.target.checked)}
                      />
                    }
                    label="Enable Signal Generation"
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={settings.enableNotifications}
                        onChange={(e) => handleSettingChange('enableNotifications', e.target.checked)}
                      />
                    }
                    label="Enable Notifications"
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    select
                    label="Log Level"
                    value={settings.logLevel}
                    onChange={(e) => handleSettingChange('logLevel', e.target.value)}
                    SelectProps={{ native: true }}
                  >
                    <option value="error">Error</option>
                    <option value="warn">Warning</option>
                    <option value="info">Info</option>
                    <option value="debug">Debug</option>
                  </TextField>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Action Buttons */}
      <Box sx={{ mt: 3, display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
        <Button
          variant="outlined"
          onClick={handleResetSettings}
          disabled={loading}
        >
          Reset to Default
        </Button>
        <Button
          variant="contained"
          startIcon={<Save />}
          onClick={handleSaveSettings}
          disabled={loading}
        >
          {loading ? <LinearProgress sx={{ width: 20, height: 20 }} /> : 'Save Settings'}
        </Button>
      </Box>
    </Box>
  );
};

export default Settings;
