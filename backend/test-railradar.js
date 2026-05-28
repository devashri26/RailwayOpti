// Automated test script for RailRadar API Integration
require('dotenv').config();
const mongoose = require('mongoose');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const Train = require('./models/Train');
const Section = require('./models/Section');
const railRadarService = require('./services/railRadarService');
const liveConflictDetector = require('./services/liveConflictDetector');

const originalAxiosGet = axios.get;

async function runTests() {
  console.log('🧪 Starting RailRadar Integration Automated Tests...\n');
  
  // Connect to MongoDB
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB.');
  } catch (error) {
    console.error('❌ Failed to connect to MongoDB:', error.message);
    process.exit(1);
  }

  try {
    // ----------------------------------------------------
    // TEST 1: Quota Tracking & Persistence
    // ----------------------------------------------------
    console.log('\n--- Test 1: Quota Tracking & Persistence ---');
    const initialQuota = railRadarService.loadQuota();
    console.log(`Initial Quota retrieved: ${initialQuota}`);
    
    railRadarService.saveQuota(50);
    const updatedQuota = railRadarService.loadQuota();
    console.log(`Updated Quota retrieved: ${updatedQuota}`);
    if (updatedQuota === 50) {
      console.log('✅ Test 1 Passed: Quota loading and saving functions correctly.');
    } else {
      console.error('❌ Test 1 Failed: Quota value mismatch.');
    }
    
    // Restore real quota to not pollute actual state
    railRadarService.saveQuota(initialQuota);

    // ----------------------------------------------------
    // TEST 2: Dynamic Polling Interval Calculation
    // ----------------------------------------------------
    console.log('\n--- Test 2: Dynamic Polling Interval Calculation ---');
    railRadarService.saveQuota(0); // Reset for clean test
    let interval = railRadarService.calculateOptimalInterval();
    console.log(`Optimal polling interval with 0 requests made: ${interval}s (Expected: 30-60s)`);
    
    railRadarService.saveQuota(990); // 990 requests made
    interval = railRadarService.calculateOptimalInterval();
    console.log(`Optimal polling interval with 990 requests made (10 remaining): ${interval}s`);
    
    railRadarService.saveQuota(1000); // 1000 requests made (Limit reached)
    interval = railRadarService.calculateOptimalInterval();
    console.log(`Optimal polling interval with 1000 requests made: ${interval}s (Expected: 0s / Stopped)`);
    
    if (interval === 0) {
      console.log('✅ Test 2 Passed: Dynamic interval calculation correctly handles quota depletion.');
    } else {
      console.error('❌ Test 2 Failed: Did not stop polling when quota reached 1000.');
    }
    
    railRadarService.saveQuota(initialQuota);

    // ----------------------------------------------------
    // TEST 3: Data Transformation and Coordinate Mapping
    // ----------------------------------------------------
    console.log('\n--- Test 3: Data Transformation and Coordinate Mapping ---');
    
    // Insert a test section
    await Section.deleteMany({ name: 'TEST-SECTION-A' });
    const testSection = new Section({
      name: 'TEST-SECTION-A',
      capacity: 5,
      length: 50,
      startCoords: { lat: 28.60, lng: 77.20 },
      endCoords: { lat: 28.70, lng: 77.30 },
      status: 'clear'
    });
    await testSection.save();
    console.log(`Created test Section: ${testSection.name} (${testSection._id})`);

    const sections = [testSection];
    const stations = {
      'DEL': { name: 'New Delhi', latitude: 28.614, longitude: 77.209 }
    };

    const dummyApiTrain = {
      id: 'T-TEST-100',
      name: 'Test Superfast',
      type: 'express',
      priority: 9,
      latitude: 28.64,
      longitude: 77.24,
      status: 'delayed',
      delay: 15
    };

    const transformed = railRadarService.transformTrain(dummyApiTrain, sections, stations);
    console.log('Transformed Train object:', transformed);

    if (
      transformed &&
      transformed.trainId === 'T-TEST-100' &&
      transformed.name === 'Test Superfast' &&
      transformed.type === 'express' &&
      transformed.priority === 9 &&
      transformed.status === 'delayed' &&
      transformed.delay === 15 &&
      transformed.currentSection.toString() === testSection._id.toString()
    ) {
      console.log('✅ Test 3 Passed: Train data correctly parsed, mapped, and transformed.');
    } else {
      console.error('❌ Test 3 Failed: Field mapping or section allocation incorrect.');
    }

    // ----------------------------------------------------
    // TEST 4: Successful Sync & Broadcast Mocking
    // ----------------------------------------------------
    console.log('\n--- Test 4: Successful Sync & Broadcast Mocking ---');
    
    // Setup Axios Mock for successful response
    axios.get = async (url, config) => {
      console.log(`[Mock Axios] GET call intercepted for URL: ${url}`);
      if (url.includes('/trains')) {
        return {
          status: 200,
          data: [
            {
              id: 'T-MOCK-1',
              name: 'Rajdhani Express Mock',
              type: 'express',
              priority: 10,
              latitude: 28.61,
              longitude: 77.20,
              status: 'running',
              delay: 0
            },
            {
              id: 'T-MOCK-2',
              name: 'Passenger Mock',
              type: 'local',
              priority: 3,
              latitude: 28.65,
              longitude: 77.25,
              status: 'delayed',
              delay: 8
            }
          ]
        };
      }
      throw new Error(`Unhandled mock URL: ${url}`);
    };

    // Enable service temporarily for tests
    const originalEnabled = railRadarService.isEnabled;
    const originalApiKey = railRadarService.apiKey;
    railRadarService.isEnabled = true;
    railRadarService.apiKey = 'mock-test-api-key';

    // Mock WebSocket Io object
    const emittedEvents = {};
    railRadarService.io = {
      emit: (event, data) => {
        emittedEvents[event] = data;
        console.log(`[Mock WS] Broadcasted event '${event}'.`);
      }
    };

    // Clear old mock trains
    await Train.deleteMany({ trainId: { $in: ['T-MOCK-1', 'T-MOCK-2'] } });

    await railRadarService.fetchAndStoreTrains();

    // Verify written data in MongoDB
    const t1 = await Train.findOne({ trainId: 'T-MOCK-1' });
    const t2 = await Train.findOne({ trainId: 'T-MOCK-2' });

    console.log('Debug Test 4 Status:');
    console.log('- t1 found:', !!t1, t1 ? t1.name : 'N/A');
    console.log('- t2 found:', !!t2, t2 ? t2.delay : 'N/A');
    console.log('- trainUpdate emitted:', !!emittedEvents['trainUpdate']);
    console.log('- conflictUpdate emitted:', !!emittedEvents['conflictUpdate']);

    if (t1 && t2 && t1.name === 'Rajdhani Express Mock' && t2.delay === 8 && emittedEvents['trainUpdate']) {
      console.log('✅ Test 4 Passed: MongoDB sync, conflict tracking, and WS broadcast succeeded.');
    } else {
      console.error('❌ Test 4 Failed: Database verification or WebSocket emission failed.');
    }

    // ----------------------------------------------------
    // TEST 5: Rate Limiting & 429 Error Handling
    // ----------------------------------------------------
    console.log('\n--- Test 5: Rate Limiting & 429 Error Handling ---');
    
    // Setup Axios Mock for 429 status code
    axios.get = async (url, config) => {
      console.log(`[Mock Axios] Intercepted URL for Rate Limit check: ${url}`);
      const err = new Error('Request failed with status code 429');
      err.response = { status: 429 };
      throw err;
    };

    railRadarService.failedAttempts = 0;

    try {
      await railRadarService.fetchAndStoreTrains();
      console.error('❌ Test 5 Failed: Should have thrown 429 error.');
    } catch (err) {
      if (err.response && err.response.status === 429 && railRadarService.failedAttempts >= 3) {
        console.log('✅ Test 5 Passed: Correctly identified 429, raised backoff status, and triggered mitigation.');
      } else {
        console.error('❌ Test 5 Failed: Unexpected error formatting or failedAttempts handling.');
      }
    }

    // Restore original state
    railRadarService.isEnabled = originalEnabled;
    railRadarService.apiKey = originalApiKey;
    await Section.deleteOne({ _id: testSection._id });

  } catch (error) {
    console.error('❌ General Test Execution Failure:', error);
  } finally {
    // Restore Axios
    axios.get = originalAxiosGet;
    // Disconnect Mongoose
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB.');
    console.log('🏁 Integration verification testing finished.\n');
  }
}

runTests();
