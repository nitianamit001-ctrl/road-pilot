const fs = require('fs');
const path = require('path');
const mongoose = require('../backend/node_modules/mongoose');

async function exportBatches() {
  try {
    await mongoose.connect('mongodb://127.0.0.1:27017/roadpilot');
    const db = mongoose.connection.db;

    // 1. Fetch all live batches
    const liveBatches = await db.collection('telemetry_batches')
      .find({ dataSource: 'LIVE' })
      .toArray();

    // 2. Fetch sample of demo batches to balance
    const demoBatches = await db.collection('telemetry_batches')
      .find({ dataSource: 'DEMO' })
      .limit(1000)
      .toArray();

    // 3. Fetch all detection observations
    const observations = await db.collection('detection_observations')
      .find({})
      .toArray();

    const output = {
      liveBatchesCount: liveBatches.length,
      demoBatchesCount: demoBatches.length,
      observationsCount: observations.length,
      liveBatches: liveBatches.map(b => ({
        sessionId: b.sessionId,
        deviceId: b.deviceId,
        dataSource: b.dataSource,
        samples: b.samples,
        gpsFix: b.gpsFix
      })),
      observations: observations.map(o => ({
        windowId: o.windowId,
        predictedClass: o.predictedClass,
        dataSource: o.dataSource,
        impactIntensity: o.measuredImpactIntensity
      }))
    };

    const outPath = path.join(__dirname, 'data', 'mongo_batches.json');
    fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
    console.log(`Successfully exported ${liveBatches.length} live batches and ${demoBatches.length} demo batches to ${outPath}`);
  } catch (err) {
    console.error('Export failed:', err);
  } finally {
    await mongoose.disconnect();
  }
}

exportBatches();

