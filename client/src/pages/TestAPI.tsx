import React, { useState, useEffect } from 'react';
import { Box, Typography, Button, Card, CardContent, Alert } from '@mui/material';
import { apiService } from '../services/apiService';

const TestAPI: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    testAPI();
  }, []);

  const testAPI = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('🧪 Starting API test...');
      
      const [healthData, statsData, signalsData] = await Promise.all([
        apiService.getHealthStatus(),
        apiService.getSignalStats('24h'),
        apiService.getSignals({ limit: 5 }),
      ]);
      
      console.log('✅ API responses received:');
      console.log('Health:', healthData.data);
      console.log('Stats:', statsData.data);
      console.log('Signals:', signalsData.data);
      
      setData({
        health: healthData.data,
        stats: statsData.data,
        signals: signalsData.data,
      });
      
      console.log('✅ Data set successfully');
      
    } catch (err: any) {
      setError(err.message || 'API Error');
      console.error('❌ API Test Error:', err);
      console.error('Error details:', err.response?.data || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        API Test
      </Typography>
      
      <Button
        variant="contained"
        onClick={testAPI}
        disabled={loading}
        sx={{ mb: 3 }}
      >
        {loading ? 'Testing...' : 'Test API'}
      </Button>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {data && (
        <Box>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Health Status
              </Typography>
              <pre>{JSON.stringify(data.health, null, 2)}</pre>
            </CardContent>
          </Card>

          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Signal Stats
              </Typography>
              <pre>{JSON.stringify(data.stats, null, 2)}</pre>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Recent Signals ({data.signals.length})
              </Typography>
              <pre>{JSON.stringify(data.signals, null, 2)}</pre>
            </CardContent>
          </Card>
        </Box>
      )}
    </Box>
  );
};

export default TestAPI;
