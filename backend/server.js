// ========================================
// RAILWAY OPTIMIZATION SYSTEM - BACKEND
// Fresh Server Implementation
// ========================================

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();

console.log('\n🚀 Starting Railway Optimization System Backend...\n');

// Initialize Express
const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Import Services
const aiDataService = require('./services/aiDataService');
const railRadarService = require('./services/railRadarService');
const trainSimulator = require('./services/trainSimulator');
const liveConflictDetector = require('./services/liveConflictDetector');

// Import Models
const Train = require('./models/Train');
const Section = require('./models/Section');

// Import Routes
const simulationRoutes = require('./routes/simulation');
const trainRoutes = require('./routes/trains');
const aiRoutes = require('./routes/ai');

console.log('✅ All modules loaded successfully\n');

// ========================================
// DATABASE CONNECTION
// ========================================
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB Atlas'))
  .catch(err => console.error('❌ Database connection error:', err));

// ========================================
// API ROUTES
// ========================================

// Home route
app.get('/', (req, res) => {
  res.json({ 
    message: '🚂 Railway Optimization System API',
    version: '2.0',
    status: 'running',
    endpoints: {
      ai: '/api/ai/*',
      trains: '/api/trains/*',
      simulation: '/api/simulate'
    }
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    timestamp: new Date(),
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    simulator: 'running'
  });
});

// Get live train positions
app.get('/api/live/trains', async (req, res) => {
  try {
    if (process.env.RAILRADAR_API_ENABLED === 'true' && railRadarService.validateApiKey()) {
      const trains = await Train.find().populate('currentSection');
      const positions = trains.map(t => ({
        _id: t._id,
        trainId: t.trainId,
        trainName: t.name,
        latitude: t.latitude,
        longitude: t.longitude,
        currentStation: 'UNKNOWN',
        nextStation: 'UNKNOWN',
        progress: '100.0',
        speed: t.type === 'express' ? 100 : t.type === 'local' ? 60 : 50,
        delay: t.delay,
        status: t.status
      }));
      res.json({ success: true, count: positions.length, data: positions });
    } else {
      const positions = trainSimulator.getTrainPositions();
      res.json({ success: true, count: positions.length, data: positions });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get live conflicts
app.get('/api/live/conflicts', (req, res) => {
  try {
    const conflicts = liveConflictDetector.getActiveConflicts();
    res.json({ success: true, data: conflicts });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Inject delay (for testing)
app.post('/api/live/inject-delay', (req, res) => {
  try {
    const { trainId, delayMinutes, cause } = req.body;
    const success = trainSimulator.injectDelay(trainId, delayMinutes, cause);
    
    if (success) {
      res.json({ success: true, message: `Injected ${delayMinutes} min delay to train ${trainId}` });
    } else {
      res.status(404).json({ success: false, message: 'Train not found' });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// MongoDB Routes
app.get('/api/trains', async (req, res) => {
  try {
    const trains = await Train.find().populate('currentSection');
    res.json({ success: true, count: trains.length, data: trains });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/sections', async (req, res) => {
  try {
    const sections = await Section.find();
    res.json({ success: true, data: sections });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Register Route Modules
app.use('/api/ai', aiRoutes);
app.use('/api/trains', trainRoutes);
app.use('/api', simulationRoutes);

console.log('✅ Routes registered:');
console.log('   - /api/ai/* (AI Data & Analysis)');
console.log('   - /api/trains/* (Train Operations)');
console.log('   - /api/simulate (Simulation)\n');

// ========================================
// ERROR HANDLING
// ========================================

// 404 Handler
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    availableRoutes: ['/api/ai/*', '/api/trains/*', '/api/simulate']
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(err.status || 500).json({
    success: false,
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack
  });
});

// ========================================
// WEBSOCKET SETUP
// ========================================

const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

io.on('connection', async (socket) => {
  console.log('🔌 Client connected:', socket.id);
  
  // Send initial train positions
  let positions = [];
  if (process.env.RAILRADAR_API_ENABLED === 'true' && railRadarService.validateApiKey()) {
    try {
      const trains = await Train.find().populate('currentSection');
      positions = trains.map(t => ({
        _id: t._id,
        trainId: t.trainId,
        name: t.name,
        type: t.type,
        priority: t.priority,
        latitude: t.latitude,
        longitude: t.longitude,
        status: t.status,
        delay: t.delay,
        currentSection: t.currentSection,
        lastUpdated: t.lastUpdated,
        speed: t.type === 'express' ? 100 : t.type === 'local' ? 60 : 50
      }));
    } catch (err) {
      console.error('Error fetching initial train positions for socket:', err.message);
    }
  } else {
    positions = trainSimulator.getTrainPositions();
  }
  socket.emit('trainUpdate', positions);
  
  // Send initial conflicts
  const conflicts = liveConflictDetector.getActiveConflicts();
  socket.emit('conflictUpdate', conflicts);
  
  socket.on('disconnect', () => {
    console.log('❌ Client disconnected:', socket.id);
  });
});

// Initialize and start either RailRadar API polling or mock train simulator
if (process.env.RAILRADAR_API_ENABLED === 'true') {
  if (railRadarService.validateApiKey()) {
    console.log('📡 RailRadar API Integration Enabled. Starting API polling loop...');
    railRadarService.start(io);
  } else {
    console.error('❌ Missing or invalid RAILRADAR_API_KEY. Falling back to mock simulation.');
    trainSimulator.initialize();
    trainSimulator.start(io);
  }
} else {
  console.log('ℹ️ RailRadar API Integration Disabled. Starting mock train simulation...');
  trainSimulator.initialize();
  trainSimulator.start(io);
}

// ========================================
// START SERVER
// ========================================

server.listen(PORT, () => {
  console.log('========================================');
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log('========================================');
  console.log('\n📊 Test the AI endpoints:');
  console.log(`   http://localhost:${PORT}/api/ai/statistics`);
  console.log(`   http://localhost:${PORT}/api/ai/trains`);
  console.log(`   http://localhost:${PORT}/api/ai/conflicts`);
  console.log('\n');
});
