// Copies the live data into .testdata/ (read-only on the live side) so
// `npm run dev:test` can exercise every admin action without touching real
// investors. Needs the normal API (`npm run dev`) running on :3001, and an
// admin phone + PIN: ADMIN_PHONE=... ADMIN_PIN=... npm run testdata:snapshot
import { promises as fs } from 'fs';

const base = process.env.API_URL || 'http://localhost:3001';
const admin = { 'x-admin-phone': process.env.ADMIN_PHONE || '', 'x-admin-pin': process.env.ADMIN_PIN || '' };
const sources = {
  users: ['/api/users', admin],
  admins: ['/api/admins', admin],
  overrides: ['/api/overrides', {}],
  monthlyReturns: ['/api/monthly-returns', {}],
  settings: ['/api/settings', {}],
  brokerFunds: ['/api/broker-funds', admin],
};

await fs.mkdir('.testdata', { recursive: true });
for (const [name, [route, headers]] of Object.entries(sources)) {
  const res = await fetch(base + route, { headers });
  if (!res.ok) throw new Error(`${route}: ${res.status} ${await res.text()}`);
  let data = await res.json();
  // The public settings read hides the PIN; the copy uses the PIN you gave.
  if (name === 'settings') data = { ...data, adminPin: process.env.ADMIN_PIN };
  await fs.writeFile(`.testdata/${name}.json`, JSON.stringify(data, null, 2));
  console.log(`copied ${name}`);
}
