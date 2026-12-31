'use strict'
// Pog Club. Railway starts this file with: node server.cjs
import('./server/server.js').then(m => m.start()).then(srv => {
  // A host stops the old server on every update: leave tidily, or it reports each update as a crash
  for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, () => { setTimeout(() => process.exit(0), 250).unref(); process.exitCode = 0; srv.close().catch(() => {}) })
}).catch(e => { console.error(e); process.exit(1) })
