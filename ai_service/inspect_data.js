const mongoose = require('../backend/node_modules/mongoose');

async function inspect() {
  try {
    await mongoose.connect('mongodb://127.0.0.1:27017/roadpilot');
    const db = mongoose.connection.db;

    const liveBatches = await db.collection('telemetry_batches').countDocuments({ dataSource: 'LIVE' });
    const demoBatches = await db.collection('telemetry_batches').countDocuments({ dataSource: 'DEMO' });
    console.log('Telemetry Batches - LIVE:', liveBatches, '| DEMO:', demoBatches);

    const obs = await db.collection('detection_observations').find({}).toArray();
    console.log('Total Detection Observations:', obs.length);

    const counts = {};
    for (const o of obs) {
      const key = `${o.dataSource || 'UNKNOWN'} | ${o.predictedClass}`;
      counts[key] = (counts[key] || 0) + 1;
    }
    console.log('Observations by Source and Class:');
    console.table(counts);

    // Check distinct deviceIds and sessionIds
    const liveSessions = await db.collection('telemetry_batches').distinct('sessionId', { dataSource: 'LIVE' });
    console.log('LIVE Session IDs:', liveSessions);

    const liveCount = await db.collection('telemetry_batches').countDocuments({ dataSource: 'LIVE' });
    console.log('Total LIVE batches:', liveCount);

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await mongoose.disconnect();
  }
}

inspect();

