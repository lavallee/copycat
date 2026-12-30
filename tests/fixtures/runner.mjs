// A stand-in runner (Leyline's dispatch contract, docs/dispatch.md there) for Copycat's tests.
// Each call is appended to $RUNNER_LOG. submit answers queued; status answers what
// $RUNNER_STATUS holds (a JSON file), or running when it is missing; cancel answers cancelled.
import { appendFileSync, readFileSync, existsSync } from 'node:fs';
const operation = process.argv.at(-1);
const input = JSON.parse(readFileSync(0, 'utf8'));
appendFileSync(process.env.RUNNER_LOG, JSON.stringify({ operation, input }) + '\n');
const id = input.id || `job-${input.key}`;
if (operation === 'submit') console.log(JSON.stringify({ id, status: 'queued', summary: 'Queued for a worker.' }));
else if (operation === 'status') console.log(JSON.stringify(existsSync(process.env.RUNNER_STATUS || '') ? { id, ...JSON.parse(readFileSync(process.env.RUNNER_STATUS, 'utf8')) } : { id, status: 'running' }));
else if (operation === 'cancel') console.log(JSON.stringify({ id, status: 'cancelled' }));
else { console.error(`no ${operation}`); process.exit(2); }
