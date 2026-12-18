import os from 'os';
import { env } from '../config/env.js';

export interface NetworkInfo {
  ip: string;
  port: number;
  ingestUrl: string;
  apiBase: string;
  allIps: { interfaceName: string; address: string }[];
}

const VIRTUAL_ADAPTER_PATTERN = /vethernet|wsl|docker|virtualbox|vmware|hyper-v|vbox|loopback|tailscale|zerotier|hamachi|nordlynx/i;
const PREFERRED_ADAPTER_PATTERN = /wi-fi|wifi|wlan|wireless|ethernet|en0|eth0/i;

export function getLocalNetworkInfo(): NetworkInfo {
  const interfaces = os.networkInterfaces();
  const candidates: { interfaceName: string; address: string; priority: number }[] = [];

  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    for (const iface of list) {
      if (iface.family !== 'IPv4' || iface.internal) continue;

      let priority = 10;
      if (PREFERRED_ADAPTER_PATTERN.test(name)) priority += 20;
      if (VIRTUAL_ADAPTER_PATTERN.test(name)) priority -= 15;
      // Prefer private RFC1918 LAN ranges over link-local (169.254.x.x)
      if (iface.address.startsWith('169.254.')) priority -= 25;

      candidates.push({ interfaceName: name, address: iface.address, priority });
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);

  const primaryIp = candidates[0]?.address || '127.0.0.1';
  const port = env.PORT;

  return {
    ip: primaryIp,
    port,
    ingestUrl: `http://${primaryIp}:${port}/api/v1/telemetry`,
    apiBase: `http://${primaryIp}:${port}/api/v1`,
    allIps: candidates.map(({ interfaceName, address }) => ({ interfaceName, address }))
  };
}
