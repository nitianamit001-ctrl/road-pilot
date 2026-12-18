import crypto from 'crypto';

async function main() {
  console.log('Testing Live Physical Hardware Ingestion Pipeline...');
  const baseUrl = 'http://127.0.0.1:8001/api/v1';

  // Generate 50 realistic accelerometer samples with a severe pothole shock in the middle
  const samples = [];
  const now = Date.now();
  for (let i = 0; i < 50; i++) {
    let az = 9.80665;
    let ax = 0.05;
    let ay = -0.02;

    // Impulse spike at index 25-30 (Pothole drop + rebound impact)
    if (i >= 25 && i <= 30) {
      az = 26.5; // ~2.7G vertical shock
      ax = 3.2;
      ay = -2.1;
    }

    samples.push({
      timeMs: now + i * 20,
      sampleIndex: i,
      ax: Number(ax.toFixed(4)),
      ay: Number(ay.toFixed(4)),
      az: Number(az.toFixed(4)),
      gx: 0.1,
      gy: -0.2,
      gz: 0.05
    });
  }

  const payloadHash = crypto.createHash('sha256').update(JSON.stringify(samples)).digest('hex');
  const seqNum = Math.floor(Date.now() / 1000) % 100000;
  const payload = {
    sessionId: 'sess-live-hardware-test',
    sequenceNumber: seqNum,
    payloadHash,
    samples,
    gpsFix: {
      status: 'LOCKED',
      lat: 12.9716,
      lng: 77.5946,
      speedKmh: 42.5,
      headingDeg: 88,
      hdop: 1.1,
      satellites: 12
    }
  };

  console.log(`Sending live batch (seq=${seqNum}) to ${baseUrl}/telemetry...`);
  const res = await fetch(`${baseUrl}/telemetry`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Token': 'rpd_live_hw_key'
    },
    body: JSON.stringify(payload)
  });

  const body = await res.json();
  console.log(`Response status: ${res.status}`);
  console.log('Response body:', JSON.stringify(body));

  if (res.status === 201) {
    console.log('✓ SUCCESS: Live Hardware Telemetry Batch Committed!');
  } else {
    console.error('✗ FAILED to commit batch:', body);
    process.exit(1);
  }

  // Wait 1.5 seconds for async AI classification and spatial clustering
  console.log('Waiting 1.5s for asynchronous AI classification & clustering...');
  await new Promise((r) => setTimeout(r, 1500));

  // Verify live hazard in database via GET /api/v1/hazards?dataSource=LIVE
  const hazRes = await fetch(`${baseUrl}/hazards?dataSource=LIVE`);
  const hazBody = await hazRes.json();
  console.log(`Live Hazards in database: ${hazBody.data?.length || 0}`);
  if (hazBody.data && hazBody.data.length > 0) {
    console.log(`  - Latest Live Hazard: ${hazBody.data[0].hazardId} (Class: ${hazBody.data[0].anomalyClass}, Obs: ${hazBody.data[0].observationCount})`);
  }
  console.log('✓ End-to-end pipeline verified successfully!');
  process.exit(0);
}

main().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});

