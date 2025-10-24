import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { Box, Container } from '@mui/material';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import Analysis from './pages/Analysis';
import Signals from './pages/Signals';
import Symbols from './pages/Symbols';
import Settings from './pages/Settings';
import TestAPI from './pages/TestAPI';
import RawData from './pages/RawData';
import Futures from './pages/Futures';
import Backtest from './pages/Backtest';

function App() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Navbar />
      <Box component="main" sx={{ flexGrow: 1, py: 3 }}>
        <Container maxWidth="xl">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/analysis" element={<Analysis />} />
            <Route path="/signals" element={<Signals />} />
            <Route path="/symbols" element={<Symbols />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/test" element={<TestAPI />} />
            <Route path="/raw" element={<RawData />} />
            <Route path="/futures" element={<Futures />} />
            <Route path="/backtest" element={<Backtest />} />
          </Routes>
        </Container>
      </Box>
    </Box>
  );
}

export default App;
