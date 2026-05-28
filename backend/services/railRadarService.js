const axios = require('axios');
const fs = require('fs');
const path = require('path');
const Train = require('../models/Train');
const Section = require('../models/Section');
const aiDataService = require('./aiDataService');
const liveConflictDetector = require('./liveConflictDetector');

const QUOTA_FILE = path.join(__dirname, '../data/api_quota.json');
const BASE_URL = 'https://api.railradar.org/api/v1';

class RailRadarService {
  constructor() {
    this.apiKey = process.env.RAILRADAR_API_KEY;
    this.isEnabled = process.env.RAILRADAR_API_ENABLED === 'true';
    this.intervalId = null;
    this.failedAttempts = 0;
    this.currentPollingInterval = 30; // default 30 seconds
    this.io = null;
  }

  // Load monthly quota from JSON
  loadQuota() {
    try {
      const dataDir = path.join(__dirname, '../data');
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      if (fs.existsSync(QUOTA_FILE)) {
        const data = fs.readFileSync(QUOTA_FILE, 'utf8');
        const parsed = JSON.parse(data);
        const currentMonth = new Date().toISOString().slice(0, 7); // "YYYY-MM"
        
        if (parsed.month === currentMonth) {
          return parsed.requestCount || 0;
        }
      }
    } catch (error) {
      console.error('Error loading quota file:', error.message);
    }
    return 0;
  }

  // Save monthly quota to JSON
  saveQuota(count) {
    try {
      const dataDir = path.join(__dirname, '../data');
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      const currentMonth = new Date().toISOString().slice(0, 7);
      fs.writeFileSync(
        QUOTA_FILE,
        JSON.stringify({ month: currentMonth, requestCount: count }, null, 2),
        'utf8'
      );
    } catch (error) {
      console.error('Error saving quota file:', error.message);
    }
  }

  // Increment request count and check limit
  incrementRequestCount() {
    const currentCount = this.loadQuota() + 1;
    this.saveQuota(currentCount);

    console.log(`📊 RailRadar API Request Count: ${currentCount}/1000`);

    if (currentCount >= 900 && currentCount < 1000) {
      console.warn(`⚠️ WARNING: RailRadar API request count has reached 90% of the monthly rate limit (${currentCount}/1000).`);
    }

    return currentCount;
  }

  // Calculate remaining seconds and optimal polling interval
  calculateOptimalInterval() {
    const currentCount = this.loadQuota();
    const remainingRequests = 1000 - currentCount;
    
    if (remainingRequests <= 0) {
      console.error('❌ RailRadar API: Monthly rate limit of 1000 requests reached. Polling stopped.');
      this.stop();
      return 0;
    }

    const now = new Date();
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
    const remainingSeconds = Math.max(0, Math.floor((endOfMonth - now) / 1000));
    
    let optimalInterval = Math.floor(remainingSeconds / remainingRequests);

    // Apply backoff if there are failed attempts
    if (this.failedAttempts > 0) {
      optimalInterval = Math.min(this.currentPollingInterval * Math.pow(2, this.failedAttempts), 300);
      console.log(`🔄 Exponential backoff active. Polling in ${optimalInterval} seconds (Failed attempts: ${this.failedAttempts}).`);
      return optimalInterval;
    }

    // Clamp between 30 and 60 seconds
    if (optimalInterval < 30) optimalInterval = 30;
    if (optimalInterval > 60) optimalInterval = 60;

    this.currentPollingInterval = optimalInterval;
    return optimalInterval;
  }

  // Validate API key presence
  validateApiKey() {
    if (!this.apiKey || this.apiKey === 'your_railradar_api_key_here') {
      console.error('❌ RailRadar API validation failed: RAILRADAR_API_KEY environment variable is missing or placeholder.');
      return false;
    }
    return true;
  }

  // Start polling
  start(io) {
    if (!this.isEnabled) {
      console.log('ℹ️ RailRadar API integration is disabled by configuration.');
      return;
    }

    if (!this.validateApiKey()) {
      console.error('❌ RailRadar API Service: Key validation failed. Preventing requests.');
      return;
    }

    this.io = io;
    console.log('🚀 Starting RailRadar API Service polling loop...');
    this.poll();
  }

  // Stop polling
  stop() {
    if (this.intervalId) {
      clearTimeout(this.intervalId);
      this.intervalId = null;
      console.log('🛑 RailRadar API Service stopped.');
    }
  }

  // Single poll execution
  async poll() {
    try {
      const currentCount = this.loadQuota();
      if (currentCount >= 1000) {
        console.error('❌ RailRadar API: Monthly limit reached. Polling paused.');
        this.calculateOptimalInterval(); // stop/handle
        return;
      }

      await this.fetchAndStoreTrains();
      this.failedAttempts = 0; // reset failures on success
    } catch (error) {
      this.failedAttempts++;
      console.error(`❌ RailRadar API Poll Error (Attempt ${this.failedAttempts}):`, error.message);
      
      // Log to error log with timestamp
      this.logError(error);
    }

    // Reschedule next poll
    const nextInterval = this.calculateOptimalInterval();
    if (nextInterval > 0) {
      console.log(`⏱️ Next RailRadar API poll in ${nextInterval} seconds.`);
      this.intervalId = setTimeout(() => this.poll(), nextInterval * 1000);
    }
  }

  // Log error with details
  logError(error) {
    try {
      const logDir = path.join(__dirname, '../logs');
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }
      const logFile = path.join(logDir, 'api_errors.log');
      const logEntry = `[${new Date().toISOString()}] Error: ${error.message}\nStack: ${error.stack || 'N/A'}\n\n`;
      fs.appendFileSync(logFile, logEntry, 'utf8');
    } catch (err) {
      console.error('Failed to write to error log:', err.message);
    }
  }

  // Main work: fetch from API, transform, persist, broadcast
  async fetchAndStoreTrains() {
    console.log(`📡 Fetching live trains from RailRadar API (${new Date().toLocaleTimeString()})...`);
    
    this.incrementRequestCount();

    let response;
    try {
      response = await axios.get(`${BASE_URL}/trains`, {
        headers: { 'X-API-Key': this.apiKey },
        timeout: 10000
      });
    } catch (err) {
      if (err.response?.status === 429) {
        console.error('❌ RailRadar API returned 429 Rate Limit error.');
        // Set failedAttempts high to trigger maximum backoff immediately
        this.failedAttempts = Math.max(this.failedAttempts, 3);
        throw err;
      }
      throw err;
    }

    const apiTrains = response.data;
    if (!apiTrains || !Array.isArray(apiTrains)) {
      throw new Error('Malformed or empty train data returned from RailRadar API.');
    }

    console.log(`✅ Received ${apiTrains.length} trains from RailRadar API. Transforming and storing...`);

    // Fetch database sections and station data for mapping
    const sections = await Section.find();
    const stations = aiDataService.loadStations();

    const apiTrainIds = [];
    const updatedTrainsForBroadcast = [];

    for (const apiTrain of apiTrains) {
      try {
        const transformed = this.transformTrain(apiTrain, sections, stations);
        if (!transformed) continue;

        apiTrainIds.push(transformed.trainId);

        // Find or create in MongoDB (preserving _id if already exists)
        let mongoTrain = await Train.findOne({ trainId: transformed.trainId });
        
        if (mongoTrain) {
          // Update fields
          mongoTrain.name = transformed.name;
          mongoTrain.type = transformed.type;
          mongoTrain.priority = transformed.priority;
          mongoTrain.latitude = transformed.latitude;
          mongoTrain.longitude = transformed.longitude;
          mongoTrain.status = transformed.status;
          mongoTrain.delay = transformed.delay;
          mongoTrain.currentSection = transformed.currentSection;
          mongoTrain.lastUpdated = new Date();
          await mongoTrain.save();
        } else {
          // Create new record
          mongoTrain = new Train({
            ...transformed,
            lastUpdated: new Date()
          });
          await mongoTrain.save();
        }

        // Notify live conflict detector
        const closestStation = this.findClosestStation(transformed.latitude, transformed.longitude, stations) || 'UNKNOWN';
        liveConflictDetector.updateTrainPosition(
          transformed.trainId,
          closestStation,
          new Date(),
          transformed.type === 'express' ? 100 : transformed.type === 'local' ? 60 : 50
        );

        updatedTrainsForBroadcast.push({
          _id: mongoTrain._id,
          trainId: mongoTrain.trainId,
          name: mongoTrain.name,
          type: mongoTrain.type,
          priority: mongoTrain.priority,
          latitude: mongoTrain.latitude,
          longitude: mongoTrain.longitude,
          status: mongoTrain.status,
          delay: mongoTrain.delay,
          currentSection: mongoTrain.currentSection,
          lastUpdated: mongoTrain.lastUpdated,
          speed: transformed.type === 'express' ? 100 : transformed.type === 'local' ? 60 : 50
        });

      } catch (innerErr) {
        console.error(`Failed to process train ${apiTrain.id || 'unknown'}:`, innerErr.message);
      }
    }

    // Clean up or remove trains in MongoDB that are NOT in the RailRadar API response
    const deleteResult = await Train.deleteMany({ trainId: { $nin: apiTrainIds } });
    if (deleteResult.deletedCount > 0) {
      console.log(`🧹 Removed ${deleteResult.deletedCount} inactive trains not present in latest RailRadar API response.`);
    }

    console.log(`💾 MongoDB synchronization complete. Successfully updated ${updatedTrainsForBroadcast.length} trains.`);

    // Broadcast to WebSocket clients immediately
    if (this.io && updatedTrainsForBroadcast.length > 0) {
      this.io.emit('trainUpdate', updatedTrainsForBroadcast);
      
      const conflicts = liveConflictDetector.getActiveConflicts();
      this.io.emit('conflictUpdate', conflicts);
    }
  }

  // Data Transformation
  transformTrain(apiTrain, sections, stations) {
    const trainId = apiTrain.id || apiTrain.trainId || apiTrain.train_id;
    const name = apiTrain.name || apiTrain.trainName || apiTrain.train_name;

    if (!trainId || !name) {
      return null; // Skip invalid train entry
    }

    const latitude = Number(apiTrain.latitude || apiTrain.lat || 0);
    const longitude = Number(apiTrain.longitude || apiTrain.lng || apiTrain.lon || 0);

    // Map priority (1-10)
    let priority = Number(apiTrain.priority);
    if (isNaN(priority) || priority < 1 || priority > 10) {
      priority = apiTrain.type === 'express' ? 9 : 5;
    }

    // Map type ('express', 'local', 'freight')
    let type = apiTrain.type || apiTrain.trainType || apiTrain.train_type || 'local';
    type = type.toLowerCase();
    if (!['express', 'local', 'freight'].includes(type)) {
      type = 'local';
    }

    // Map status ('running', 'delayed', 'stopped')
    let status = apiTrain.status || 'running';
    status = status.toLowerCase();
    if (status === 'on-time' || status === 'ontime') {
      status = 'running';
    }
    if (!['running', 'delayed', 'stopped'].includes(status)) {
      status = 'running';
    }

    // Delay in minutes
    let delay = Number(apiTrain.delay || apiTrain.delayMinutes || apiTrain.delay_minutes || 0);
    if (isNaN(delay)) {
      delay = 0;
    }

    // Map coordinates to section
    const currentSection = this.findClosestSection(latitude, longitude, sections);

    return {
      trainId: String(trainId),
      name: String(name),
      type,
      priority,
      latitude,
      longitude,
      status,
      delay,
      currentSection
    };
  }

  // Map train location to nearest section
  findClosestSection(lat, lng, sections) {
    if (!sections || sections.length === 0) return null;
    let closestSection = null;
    let minDistance = Infinity;

    for (const section of sections) {
      if (section.startCoords && section.endCoords) {
        const midLat = (section.startCoords.lat + section.endCoords.lat) / 2;
        const midLng = (section.startCoords.lng + section.endCoords.lng) / 2;
        const distance = Math.sqrt(Math.pow(lat - midLat, 2) + Math.pow(lng - midLng, 2));

        if (distance < minDistance) {
          minDistance = distance;
          closestSection = section._id;
        }
      }
    }
    return closestSection;
  }

  // Map coordinates to closest station code
  findClosestStation(lat, lng, stations) {
    if (!stations) return null;
    let closestStation = null;
    let minDistance = Infinity;

    for (const [code, station] of Object.entries(stations)) {
      if (station.latitude && station.longitude) {
        const distance = Math.sqrt(
          Math.pow(lat - station.latitude, 2) + Math.pow(lng - station.longitude, 2)
        );
        if (distance < minDistance) {
          minDistance = distance;
          closestStation = code;
        }
      }
    }
    return closestStation;
  }

  // ----------------------------------------------------
  // BACKWARD COMPATIBLE MOCK ENDPOINTS (used by routes)
  // ----------------------------------------------------

  async searchTrain(trainNumber) {
    if (this.isEnabled && this.validateApiKey()) {
      this.incrementRequestCount();
      const response = await axios.get(`${BASE_URL}/trains/${trainNumber}`, {
        headers: { 'X-API-Key': this.apiKey }
      });
      return response.data;
    } else {
      // Fallback: search locally/mock
      return { trainId: trainNumber, name: 'Shatabdi Express', type: 'express', priority: 10 };
    }
  }

  async getLiveTrainStatus(trainNumber, departureDate) {
    if (this.isEnabled && this.validateApiKey()) {
      this.incrementRequestCount();
      const response = await axios.get(`${BASE_URL}/trains/${trainNumber}`, {
        headers: { 'X-API-Key': this.apiKey }
      });
      return response.data;
    } else {
      // Fallback mock status
      return { trainId: trainNumber, status: 'running', delay: 0, speed: 80 };
    }
  }

  async getMultipleTrains(trainNumbers, departureDate) {
    const promises = trainNumbers.map(num => this.getLiveTrainStatus(num, departureDate));
    const results = await Promise.allSettled(promises);
    return results.map((result, index) => ({
      trainNumber: trainNumbers[index],
      status: result.status,
      data: result.status === 'fulfilled' ? result.value : null,
      error: result.status === 'rejected' ? result.reason.message : null
    }));
  }
}

const railRadarService = new RailRadarService();
module.exports = railRadarService;

// Also support destructuring imports
module.exports.searchTrain = railRadarService.searchTrain.bind(railRadarService);
module.exports.getLiveTrainStatus = railRadarService.getLiveTrainStatus.bind(railRadarService);
module.exports.getMultipleTrains = railRadarService.getMultipleTrains.bind(railRadarService);
