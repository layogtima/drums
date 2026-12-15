// Writes a self-signed certificate for this machine's LAN addresses to .cert/, so
// `pnpm phone` can serve HTTPS. Browsers only allow the microphone on HTTPS or localhost.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';

const ips = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n && n.family === 'IPv4' && !n.internal)
  .map((n) => n.address);
if (!existsSync('.cert/cert.pem')) {
  mkdirSync('.cert', { recursive: true });
  const alt = ['DNS:localhost', 'IP:127.0.0.1', ...ips.map((ip) => `IP:${ip}`)].join(',');
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '365',
      '-keyout',
      '.cert/key.pem',
      '-out',
      '.cert/cert.pem',
      '-subj',
      '/CN=hit-things.local',
      '-addext',
      `subjectAltName=${alt}`,
    ],
    { stdio: 'ignore' },
  );
  console.log('wrote .cert/ (self-signed, 365 days)');
}
console.log('\nOn your phone, same Wi-Fi, open:');
for (const ip of ips) console.log(`  https://${ip}:5173`);
console.log('The browser will warn that the certificate is self-signed. Accept it once.\n');
