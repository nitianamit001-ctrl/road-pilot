/*
 * ============================================================================
 * RoadPilot — ESP32 + MPU6050 Hardware Telemetry Firmware
 * ============================================================================
 * Hardware:
 *   - ESP32 Development Board (NodeMCU / ESP32-WROOM-32)
 *   - MPU6050 6-DOF IMU (Accelerometer + Gyroscope)
 *   - NEO-6M / NEO-7M / Generic NMEA GPS Module
 *
 * Pin Connections:
 *   MPU6050 (I2C):
 *   - VCC -> 3.3V (or 5V)
 *   - GND -> GND
 *   - SCL -> GPIO 22
 *   - SDA -> GPIO 21
 *
 *   GPS Module (Hardware Serial 2):
 *   - VCC -> 3.3V / 5V
 *   - GND -> GND
 *   - TX (GPS) -> GPIO 16 (ESP32 RX2)
 *   - RX (GPS) -> GPIO 17 (ESP32 TX2)
 *
 * Required Libraries (Install via Arduino Library Manager):
 *   1. "ArduinoJson" (by Benoit Blanchon - v6 or v7)
 *   2. "TinyGPSPlus" (by Mikal Hart)
 *   3. Built-in: WiFi, HTTPClient, Wire
 * ============================================================================
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <ArduinoJson.h>
#include <TinyGPSPlus.h>
#include "mbedtls/sha256.h"

// ============================================================================
// USER CONFIGURATION — Edit these 4 values for your local network!
// ============================================================================
const char* WIFI_SSID     = "YOUR_WIFI_NAME";        // Your Wi-Fi Name / Hotspot
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";    // Your Wi-Fi Password

// Your Laptop's Local IP address (run 'ipconfig' in command prompt to check)
// Configured to your active Wi-Fi IP:
const char* BACKEND_URL   = "http://10.121.111.205:8001/api/v1/telemetry";

// Device API Ingestion Token (Default physical live hardware token pre-seeded in MongoDB)
const char* DEVICE_TOKEN  = "rpd_live_hw_key";

// ============================================================================
// GPS MODULE HARDWARE CONFIGURATION (Serial2)
// ============================================================================
#define GPS_RX_PIN          16      // Connect to GPS TX
#define GPS_TX_PIN          17      // Connect to GPS RX
#define GPS_BAUD_RATE       9600    // Standard NMEA baud rate

TinyGPSPlus gps;
HardwareSerial gpsSerial(2);        // Use ESP32 Hardware UART2

// ============================================================================
// MOTOR & DRIVE KINEMATICS (Velocity calculation without speed sensor)
// ============================================================================
// Rated motor speed: 100 RPM.
// Standard robot chassis wheel diameter: 65mm (0.065m).
// Circumference C = pi * 0.065m = 0.2042 m/rev.
// Linear Speed v = (100 / 60) * 0.2042 m/s = 0.3403 m/s -> 1.225 km/h.
#define MOTOR_RATED_RPM       100.0   // 100 RPM Motor
#define WHEEL_DIAMETER_MM     65.0    // 65mm Wheel Diameter (edit if using 68mm/60mm)
#define MOTION_THRESH_MS2     0.18    // IMU vibration threshold detecting car in motion (m/s²)

// ============================================================================
// HARDWARE & TELEMETRY CONSTANTS
// ============================================================================
#define MPU_ADDR            0x68
#define SAMPLE_RATE_HZ      50      // 50 samples per second
#define SAMPLE_INTERVAL_MS  20      // 20ms between samples (1000 / 50)
#define BATCH_SIZE          50      // 50 samples per 1.0-second HTTP batch

// Calibration offsets (determined during stationary calibration)
float bias_ax = 0.0;
float bias_ay = 0.0;
float bias_az = 0.0; // Detrended from 9.80665 m/s²
float bias_gx = 0.0;
float bias_gy = 0.0;
float bias_gz = 0.0;

// Telemetry State
uint32_t sequenceNumber = 1;
char sessionId[32];
unsigned long lastSampleTime = 0;
int sampleIndexInBatch = 0;

// Struct to store a single 20ms kinematic reading
struct TelemetrySample {
  uint32_t timeMs;
  int sampleIndex;
  float ax;
  float ay;
  float az;
  float gx;
  float gy;
  float gz;
};

TelemetrySample sampleBuffer[BATCH_SIZE];

// ============================================================================
// MPU6050 RAW I2C FUNCTIONS
// ============================================================================
void initMPU6050() {
  Wire.begin(21, 22, 400000); // SDA = GPIO 21, SCL = GPIO 22, 400kHz Fast I2C

  // Wake up MPU6050 (clear sleep bit in PWR_MGMT_1)
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x6B);
  Wire.write(0x00);
  Wire.endTransmission(true);

  // Set Accelerometer to ±4G range (AFS_SEL = 1 -> write 0x08 to ACCEL_CONFIG 0x1C)
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x1C);
  Wire.write(0x08);
  Wire.endTransmission(true);

  // Set Gyroscope to ±500 deg/s range (FS_SEL = 1 -> write 0x08 to GYRO_CONFIG 0x1B)
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x1B);
  Wire.write(0x08);
  Wire.endTransmission(true);

  Serial.println("[MPU6050] Initialized in ±4G / ±500°/s mode.");
}

void calibrateMPU6050() {
  Serial.println("[MPU6050] Calibrating static zero-bias... KEEP SENSOR FLAT AND STILL!");
  long sum_ax = 0, sum_ay = 0, sum_az = 0;
  long sum_gx = 0, sum_gy = 0, sum_gz = 0;
  const int CALIB_SAMPLES = 200;

  for (int i = 0; i < CALIB_SAMPLES; i++) {
    Wire.beginTransmission(MPU_ADDR);
    Wire.write(0x3B);
    Wire.endTransmission(false);
    Wire.requestFrom(MPU_ADDR, 14, true);

    int16_t raw_ax = (Wire.read() << 8) | Wire.read();
    int16_t raw_ay = (Wire.read() << 8) | Wire.read();
    int16_t raw_az = (Wire.read() << 8) | Wire.read();
    Wire.read(); Wire.read(); // Skip temp
    int16_t raw_gx = (Wire.read() << 8) | Wire.read();
    int16_t raw_gy = (Wire.read() << 8) | Wire.read();
    int16_t raw_gz = (Wire.read() << 8) | Wire.read();

    sum_ax += raw_ax;
    sum_ay += raw_ay;
    sum_az += raw_az;
    sum_gx += raw_gx;
    sum_gy += raw_gy;
    sum_gz += raw_gz;
    delay(5);
  }

  // Calculate raw offsets
  // Scale factor: ±4G -> 8192.0 LSB/g; 1G = 9.80665 m/s²
  // Scale factor: ±500°/s -> 65.5 LSB/(°/s)
  bias_ax = ((float)(sum_ax / CALIB_SAMPLES) / 8192.0) * 9.80665;
  bias_ay = ((float)(sum_ay / CALIB_SAMPLES) / 8192.0) * 9.80665;
  bias_az = (((float)(sum_az / CALIB_SAMPLES) / 8192.0) * 9.80665) - 9.80665; // Target 1G (9.81 m/s²) baseline
  bias_gx = (float)(sum_gx / CALIB_SAMPLES) / 65.5;
  bias_gy = (float)(sum_gy / CALIB_SAMPLES) / 65.5;
  bias_gz = (float)(sum_gz / CALIB_SAMPLES) / 65.5;

  Serial.printf("[MPU6050] Calibrated. Zero offsets: Δax=%.3f, Δay=%.3f, Δaz=%.3f\n", bias_ax, bias_ay, bias_az);
}

void readSensorSample(TelemetrySample &sample) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x3B);
  Wire.endTransmission(false);
  Wire.requestFrom(MPU_ADDR, 14, true);

  if (Wire.available() >= 14) {
    int16_t raw_ax = (Wire.read() << 8) | Wire.read();
    int16_t raw_ay = (Wire.read() << 8) | Wire.read();
    int16_t raw_az = (Wire.read() << 8) | Wire.read();
    Wire.read(); Wire.read(); // Skip temp
    int16_t raw_gx = (Wire.read() << 8) | Wire.read();
    int16_t raw_gy = (Wire.read() << 8) | Wire.read();
    int16_t raw_gz = (Wire.read() << 8) | Wire.read();

    sample.timeMs = millis();
    sample.sampleIndex = sampleIndexInBatch;

    // Convert to m/s² and subtract static zero offsets
    sample.ax = (((float)raw_ax / 8192.0) * 9.80665) - bias_ax;
    sample.ay = (((float)raw_ay / 8192.0) * 9.80665) - bias_ay;
    sample.az = (((float)raw_az / 8192.0) * 9.80665) - bias_az;

    // Convert to °/s
    sample.gx = ((float)raw_gx / 65.5) - bias_gx;
    sample.gy = ((float)raw_gy / 65.5) - bias_gy;
    sample.gz = ((float)raw_gz / 65.5) - bias_gz;
  }
}

// ============================================================================
// WI-FI & HTTP TELEMETRY INGESTION TRANSMISSION
// ============================================================================
void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.printf("[WIFI] Connecting to %s ", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 25) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n[WIFI] Connected!");
    Serial.print("[WIFI] ESP32 IP Address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\n[WIFI] Connection failed. Will retry next batch.");
  }
}

String calculateSHA256(const String &input) {
  byte shaResult[32];
  mbedtls_sha256_context ctx;
  mbedtls_sha256_init(&ctx);
  mbedtls_sha256_starts(&ctx, 0); // 0 = SHA-256
  mbedtls_sha256_update(&ctx, (const unsigned char*)input.c_str(), input.length());
  mbedtls_sha256_finish(&ctx, shaResult);
  mbedtls_sha256_free(&ctx);

  char hexBuf[65];
  for (int i = 0; i < 32; i++) {
    sprintf(hexBuf + (i * 2), "%02x", shaResult[i]);
  }
  hexBuf[64] = '\0';
  return String(hexBuf);
}

void transmitBatch() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
    if (WiFi.status() != WL_CONNECTED) return;
  }

  // 1. Calculate dynamic motion & velocity from 100 RPM motor kinematics
  float sumDev = 0.0;
  for (int i = 0; i < BATCH_SIZE; i++) {
    sumDev += abs(sampleBuffer[i].az - 9.80665);
  }
  float meanDev = sumDev / BATCH_SIZE;
  bool isMoving = meanDev > MOTION_THRESH_MS2;

  // Linear speed calculation for 100 RPM motor with 65mm wheel:
  // Circumference C = pi * D = 3.14159 * 0.065 = 0.2042 m
  // Speed v = (100 RPM / 60) * 0.2042 = 0.34 m/s = 1.22 km/h
  float speedKmh = 0.0;
  if (isMoving) {
    float wheelCircumferenceMeters = (WHEEL_DIAMETER_MM / 1000.0) * 3.14159265;
    speedKmh = (MOTOR_RATED_RPM * wheelCircumferenceMeters * 60.0) / 1000.0;
  }

  // Construct JSON document (ArduinoJson buffer)
  DynamicJsonDocument doc(12288); // 12KB buffer for 50 samples
  doc["sessionId"] = sessionId;
  doc["sequenceNumber"] = sequenceNumber++;
  doc["batchTimestamp"] = millis();

  // 2. Read GPS coordinates (or fallback to 100 RPM motor kinematics if indoors / no fix)
  JsonObject gpsFix = doc.createNestedObject("gpsFix");
  if (gps.location.isValid() && gps.location.age() < 5000) {
    gpsFix["status"] = "LOCKED";
    gpsFix["lat"] = gps.location.lat();
    gpsFix["lng"] = gps.location.lng();
    gpsFix["speedKmh"] = gps.speed.isValid() ? gps.speed.kmph() : speedKmh;
    if (gps.course.isValid()) {
      gpsFix["headingDeg"] = gps.course.deg();
    } else {
      gpsFix["headingDeg"] = (char*)NULL;
    }
    gpsFix["satellites"] = gps.satellites.isValid() ? gps.satellites.value() : 0;
    gpsFix["hdop"] = gps.hdop.isValid() ? gps.hdop.hdop() : 1.0;
  } else {
    // Indoors / searching: Zero false data. Status is NO_FIX, null coordinates, 100 RPM motor velocity
    gpsFix["status"] = "NO_FIX";
    gpsFix["lat"] = (char*)NULL;
    gpsFix["lng"] = (char*)NULL;
    gpsFix["speedKmh"] = speedKmh;
    gpsFix["headingDeg"] = (char*)NULL;
    gpsFix["satellites"] = gps.satellites.isValid() ? gps.satellites.value() : 0;
  }

  JsonArray samples = doc.createNestedArray("samples");
  for (int i = 0; i < BATCH_SIZE; i++) {
    JsonObject s = samples.createNestedObject();
    s["timeMs"] = sampleBuffer[i].timeMs;
    s["sampleIndex"] = sampleBuffer[i].sampleIndex;
    s["ax"] = serialized(String(sampleBuffer[i].ax, 3));
    s["ay"] = serialized(String(sampleBuffer[i].ay, 3));
    s["az"] = serialized(String(sampleBuffer[i].az, 3));
    s["gx"] = serialized(String(sampleBuffer[i].gx, 2));
    s["gy"] = serialized(String(sampleBuffer[i].gy, 2));
    s["gz"] = serialized(String(sampleBuffer[i].gz, 2));
  }

  String samplesJson;
  serializeJson(samples, samplesJson);
  doc["payloadHash"] = calculateSHA256(samplesJson);

  String jsonPayload;
  serializeJson(doc, jsonPayload);

  // Send HTTP POST request to backend gateway
  HTTPClient http;
  http.begin(BACKEND_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Token", DEVICE_TOKEN);
  http.setTimeout(2500); // 2.5s timeout

  unsigned long tStart = millis();
  int httpCode = http.POST(jsonPayload);
  unsigned long duration = millis() - tStart;

  if (httpCode == 200 || httpCode == 201) {
    Serial.printf("[INGEST] Seq #%u ACK OK (HTTP %d, latency=%lums)\n", sequenceNumber - 1, httpCode, duration);
    Serial.printf("[GPS] Chars parsed: %lu | Fix sentences: %lu | Satellites: %u | Location: %s\n",
                  gps.charsProcessed(),
                  gps.sentencesWithFix(),
                  gps.satellites.value(),
                  gps.location.isValid() ? "LOCKED" : "NO_FIX (Searching satellites)");
  } else if (httpCode == 429) {
    // Backpressure: Server asked device to back off
    String retryAfter = http.header("Retry-After");
    int backoffSec = retryAfter.length() > 0 ? retryAfter.toInt() : 5;
    Serial.printf("[INGEST] HTTP 429 Rate Limited! Pausing for %d seconds...\n", backoffSec);
    delay(backoffSec * 1000);
  } else {
    Serial.printf("[INGEST] Error posting batch: HTTP %d (duration=%lums)\n", httpCode, duration);
  }

  http.end();
}

// ============================================================================
// SETUP & MAIN LOOP
// ============================================================================
void setup() {
  Serial.begin(115200);
  while (!Serial && millis() < 2000);

  Serial.println("\n==================================================");
  Serial.println("  RoadPilot — ESP32 Telemetry Firmware v1.0       ");
  Serial.println("==================================================");

  // Initialize GPS Hardware UART2
  gpsSerial.begin(GPS_BAUD_RATE, SERIAL_8N1, GPS_RX_PIN, GPS_TX_PIN);
  Serial.printf("[GPS] Initialized on RX=GPIO%d, TX=GPIO%d @ %d baud\n", GPS_RX_PIN, GPS_TX_PIN, GPS_BAUD_RATE);

  // Create unique session ID based on MAC address & boot time
  uint64_t chipId = ESP.getEfuseMac();
  snprintf(sessionId, sizeof(sessionId), "sess-%04X%08X-%lu", (uint16_t)(chipId >> 32), (uint32_t)chipId, millis());
  Serial.printf("[SESSION] Initialized: %s\n", sessionId);

  initMPU6050();
  calibrateMPU6050();
  connectWiFi();

  lastSampleTime = millis();
  Serial.println("[SYSTEM] Ready! Starting 50Hz continuous IMU sampling...");
}

void loop() {
  // Continuously ingest incoming GPS NMEA sentences into TinyGPS++ parser
  while (gpsSerial.available() > 0) {
    gps.encode(gpsSerial.read());
  }

  unsigned long currentTime = millis();

  // Strict 50Hz pacing: Read an IMU sample every 20ms
  if (currentTime - lastSampleTime >= SAMPLE_INTERVAL_MS) {
    lastSampleTime = currentTime;

    readSensorSample(sampleBuffer[sampleIndexInBatch]);
    sampleIndexInBatch++;

    // When 50 samples are collected (1.0 second elapsed), transmit batch
    if (sampleIndexInBatch >= BATCH_SIZE) {
      transmitBatch();
      sampleIndexInBatch = 0; // Reset batch buffer index
    }
  }
}

