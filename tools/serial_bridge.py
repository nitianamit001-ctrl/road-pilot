"""
RoadPilot — USB Serial-to-HTTP Ingestion Bridge
Usage:
    python tools/serial_bridge.py --port COM3 --baud 115200

Reads raw 50Hz JSON batches from ESP32 over USB Serial and forwards
them directly to the local Node.js backend ingestion endpoint:
    http://127.0.0.1:5000/api/v1/telemetry
"""

import sys
import argparse
import json
import time
try:
    import serial
    import requests
except ImportError:
    print("[ERROR] Required libraries missing. Please run:")
    print("        pip install pyserial requests")
    sys.exit(1)

BACKEND_URL = os.environ.get("BACKEND_URL", "http://127.0.0.1:8001/api/v1/telemetry")
DEVICE_TOKEN = os.environ.get("DEVICE_TOKEN", "rpd_live_hw_key")

def main():
    parser = argparse.ArgumentParser(description="RoadPilot USB Serial-to-HTTP Ingestion Bridge")
    parser.add_argument("--port", type=str, default="COM3", help="Serial COM port (e.g., COM3, COM4, /dev/ttyUSB0)")
    parser.add_argument("--baud", type=int, default=115200, help="Baud rate (default: 115200)")
    args = parser.parse_args()

    print("==================================================")
    print("  RoadPilot USB Serial Ingestion Bridge           ")
    print(f"  Target: {BACKEND_URL}")
    print(f"  Port:   {args.port} @ {args.baud} Baud")
    print("==================================================")

    try:
        ser = serial.Serial(args.port, args.baud, timeout=1.5)
        print(f"[SERIAL] Connected to {args.port}. Waiting for telemetry frames...")
    except Exception as e:
        print(f"[ERROR] Could not open serial port {args.port}: {e}")
        print("Tip: Check Device Manager to confirm your ESP32's COM port number.")
        sys.exit(1)

    while True:
        try:
            line = ser.readline().decode('utf-8', errors='ignore').strip()
            if not line:
                continue

            # Check if line is a JSON payload
            if line.startswith("{") and line.endswith("}"):
                try:
                    payload = json.loads(line)
                    seq = payload.get("sequenceNumber", "?")
                    samples_count = len(payload.get("samples", []))

                    t0 = time.time()
                    res = requests.post(
                        BACKEND_URL,
                        json=payload,
                        headers={
                            "Content-Type": "application/json",
                            "X-Device-Token": DEVICE_TOKEN
                        },
                        timeout=2.0
                    )
                    dt_ms = int((time.time() - t0) * 1000)

                    if res.status_code in (200, 201):
                        print(f"[BRIDGE] Forwarded Seq #{seq} ({samples_count} pkts) -> HTTP {res.status_code} ({dt_ms}ms)")
                    else:
                        print(f"[BRIDGE] Warning: Backend returned HTTP {res.status_code}: {res.text}")

                except json.JSONDecodeError:
                    print(f"[ESP32 LOG] {line}")
            else:
                # Regular debug log from ESP32
                print(f"[ESP32 LOG] {line}")

        except KeyboardInterrupt:
            print("\n[BRIDGE] Stopped by user.")
            ser.close()
            break
        except Exception as err:
            print(f"[BRIDGE ERROR] {err}")
            time.sleep(1)

if __name__ == "__main__":
    main()

