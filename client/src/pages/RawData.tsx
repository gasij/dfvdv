import React, { useState, useEffect } from 'react';
import { Box, Typography, Button, Card, CardContent, Alert, Accordion, AccordionSummary, AccordionDetails } from '@mui/material';
import { ExpandMore } from '@mui/icons-material';
import { apiService } from '../services/apiService';

const RawData: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('🔄 Loading raw data...');
      
      const [healthData, statsData, signalsData] = await Promise.all([
        apiService.getHealthStatus(),
        apiService.getSignalStats('24h'),
        apiService.getSignals({ limit: 10, active: 'true' }),
      ]);
      
      const rawData = {
        health: healthData.data,
        stats: statsData.data,
        signals: signalsData.data,
        timestamp: new Date().toISOString()
      };
      
      setData(rawData);
      console.log('✅ Raw data loaded:', rawData);
      
    } catch (err: any) {
      setError(err.message || 'API Error');
      console.error('❌ Raw data error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Raw API Data
      </Typography>
      
      <Button
        variant="contained"
        onClick={loadData}
        disabled={loading}
        sx={{ mb: 3 }}
      >
        {loading ? 'Loading...' : 'Refresh Data'}
      </Button>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {data && (
        <Box>
          <Typography variant="h6" gutterBottom>
            Data loaded at: {data.timestamp}
          </Typography>

          <Accordion>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography variant="h6">Health Status</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <pre style={{ background: '#f5f5f5', padding: '10px', borderRadius: '4px', overflow: 'auto' }}>
                {JSON.stringify(data.health, null, 2)}
              </pre>
            </AccordionDetails>
          </Accordion>

          <Accordion>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography variant="h6">Signal Stats</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <pre style={{ background: '#f5f5f5', padding: '10px', borderRadius: '4px', overflow: 'auto' }}>
                {JSON.stringify(data.stats, null, 2)}
              </pre>
            </AccordionDetails>
          </Accordion>

          <Accordion>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography variant="h6">Signals ({data.signals.length})</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <pre style={{ background: '#f5f5f5', padding: '10px', borderRadius: '4px', overflow: 'auto' }}>
                {JSON.stringify(data.signals, null, 2)}
              </pre>
            </AccordionDetails>
          </Accordion>

          <Card sx={{ mt: 3, backgroundColor: '#e8f5e8' }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Summary
              </Typography>
              <Typography variant="body1">
                <strong>Total Signals:</strong> {data.stats?.data?.overview?.total_signals || 'N/A'}<br/>
                <strong>Active Signals:</strong> {data.stats?.data?.overview?.active_signals || 'N/A'}<br/>
                <strong>Buy Signals:</strong> {data.stats?.data?.overview?.buy_signals || 'N/A'}<br/>
                <strong>Sell Signals:</strong> {data.stats?.data?.overview?.sell_signals || 'N/A'}<br/>
                <strong>Recent Signals:</strong> {data.signals?.length || 0}<br/>
                <strong>Health Status:</strong> {data.health?.status || 'N/A'}
              </Typography>
            </CardContent>
          </Card>
        </Box>
      )}
    </Box>
  );
};

export default RawData;
