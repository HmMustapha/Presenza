import { networkInterfaces } from 'node:os';
import { createApp } from './app.ts';
import { openDb } from './db.ts';

const port = Number(process.env.PORT ?? 4000);

createApp(openDb()).listen(port, '0.0.0.0', (error?: Error) => {
  if (error) throw error;
  console.log(`Presenza API : http://localhost:${port}`);
  for (const addresses of Object.values(networkInterfaces())) {
    for (const a of addresses ?? []) {
      if (a.family === 'IPv4' && !a.internal) console.log(`  réseau local : http://${a.address}:${port}`);
    }
  }
});
