import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.ts';
import { openDb } from '../src/db.ts';

const db = openDb(':memory:');
let now = 1_800_000_000_000;
const server = createApp(db, () => now).listen(0);
let base = '';

before(async () => {
  if (!server.listening) await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

const PW = 'motdepasse';
async function call(method: string, path: string, token?: string | null, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const raw = await res.text();
  return { status: res.status, body: raw.startsWith('{') ? JSON.parse(raw) : null };
}
let n = 0;
const register = (role: string, matricule = `M-${++n}`) =>
  call('POST', '/auth/register', null, { role, name: 'Test Test', matricule, password: PW });
const login = (matricule: string, password = PW) =>
  call('POST', '/auth/login', null, { matricule, password });

async function student() {
  const r = await register('student');
  return { token: r.body.token as string, id: r.body.user.id as number, matricule: r.body.user.matricule as string };
}
async function professor() {
  const r = await register('professor');
  db.prepare(`UPDATE users SET status = 'active' WHERE id = ?`).run(r.body.user.id);
  return (await login(r.body.user.matricule)).body.token as string;
}
async function admin() {
  const s = await student();
  db.prepare(`UPDATE users SET role = 'admin' WHERE id = ?`).run(s.id);
  return s;
}
async function course(prof: string) {
  const { id } = (await call('POST', '/courses', prof, { name: 'Algo' })).body;
  const { joinCode } = (await call('GET', `/courses/${id}`, prof)).body.course;
  return { id, joinCode };
}
const openSession = async (prof: string, courseId: number, minutes = 15) =>
  (await call('POST', `/courses/${courseId}/sessions`, prof, { minutes })).body.id as number;
const getQr = async (prof: string, id: number) =>
  (await call('GET', `/sessions/${id}`, prof)).body.qr as string;
const scan = (token: string, qr: string) => call('POST', '/attendance/scan', token, { qr });

test('scan marks the student present once, and both sides see it', async () => {
  const prof = await professor();
  const s = await student();
  const c = await course(prof);
  await call('POST', '/student/courses', s.token, { code: c.joinCode.toLowerCase() });
  now += 1000;
  const sid = await openSession(prof, c.id);
  const qr = await getQr(prof, sid);

  assert.equal((await call('GET', '/student/history', s.token)).body.history[0].status, 'open');
  const first = await scan(s.token, qr);
  assert.equal(first.status, 200);
  assert.equal(first.body.alreadyMarked, false);
  assert.equal((await scan(s.token, qr)).body.alreadyMarked, true);

  const view = (await call('GET', `/sessions/${sid}`, prof)).body;
  assert.equal(view.students[0].method, 'qr');
  assert.equal((await call('GET', '/student/history', s.token)).body.history[0].status, 'present');
});

test('QR codes: previous window accepted, older, forged and closed rejected', async () => {
  const prof = await professor();
  const s = await student();
  const c = await course(prof);
  await call('POST', '/student/courses', s.token, { code: c.joinCode });
  const sid = await openSession(prof, c.id);
  const qr = await getQr(prof, sid);

  now += 30_000;
  assert.equal((await scan(s.token, qr)).body.error.code, 'expired_qr');
  const fresh = await getQr(prof, sid);
  const forged = fresh.slice(0, -1) + (fresh.endsWith('A') ? 'B' : 'A');
  assert.equal((await scan(s.token, forged)).body.error.code, 'invalid_qr');
  assert.equal((await scan(s.token, 'https://example.com')).body.error.code, 'not_presenza');

  const last = await getQr(prof, sid);
  await call('POST', `/sessions/${sid}/close`, prof);
  assert.equal((await scan(s.token, last)).body.error.code, 'session_closed');
  assert.equal(await getQr(prof, sid), null);
  assert.equal((await call('GET', '/student/history', s.token)).body.history[0].status, 'absent');

  const sid2 = await openSession(prof, c.id);
  const qr2 = await getQr(prof, sid2);
  now += 15_000;
  assert.equal((await scan(s.token, qr2)).status, 200);
});

test('a session ends by itself and cannot be opened twice', async () => {
  const prof = await professor();
  const c = await course(prof);
  const sid = await openSession(prof, c.id, 5);
  assert.equal(await openSession(prof, c.id, 5), sid);
  now += 5 * 60_000;
  assert.equal((await call('GET', `/sessions/${sid}`, prof)).body.open, false);
  assert.notEqual(await openSession(prof, c.id, 5), sid);
});

test('a student who is not enrolled cannot check in', async () => {
  const prof = await professor();
  const s = await student();
  const c = await course(prof);
  const qr = await getQr(prof, await openSession(prof, c.id));
  assert.equal((await scan(s.token, qr)).body.error.code, 'not_enrolled');
});

test('joining late does not count earlier sessions as absences', async () => {
  const prof = await professor();
  const s = await student();
  const c = await course(prof);
  const sid = await openSession(prof, c.id, 1);
  now += 60_000;
  await call('POST', '/student/courses', s.token, { code: c.joinCode });
  assert.deepEqual((await call('GET', '/student/history', s.token)).body.history, []);
  assert.deepEqual((await call('GET', `/sessions/${sid}`, prof)).body.students, []);
  assert.equal((await call('GET', '/student/courses', s.token)).body.courses[0].sessions, 0);
});

test('an open session counts once the student is marked or it ends', async () => {
  const prof = await professor();
  const s = await student();
  const c = await course(prof);
  await call('POST', '/student/courses', s.token, { code: c.joinCode });
  const counts = async () => {
    const mine = (await call('GET', '/student/courses', s.token)).body.courses[0];
    const theirs = (await call('GET', `/courses/${c.id}`, prof)).body.students[0];
    assert.deepEqual([mine.attended, mine.sessions], [theirs.attended, theirs.sessions]);
    return [mine.attended, mine.sessions];
  };
  const sid = await openSession(prof, c.id, 1);
  assert.deepEqual(await counts(), [0, 0]);
  await scan(s.token, await getQr(prof, sid));
  assert.deepEqual(await counts(), [1, 1]);
  await call('PUT', `/sessions/${sid}/students/${s.id}`, prof, { present: false });
  now += 60_000;
  assert.deepEqual(await counts(), [0, 1]);
});

test('manual correction adds and removes attendance', async () => {
  const prof = await professor();
  const s = await student();
  const c = await course(prof);
  await call('POST', '/student/courses', s.token, { code: c.joinCode });
  const sid = await openSession(prof, c.id);
  const path = `/sessions/${sid}/students/${s.id}`;
  assert.equal((await call('PUT', path, prof, { present: true })).status, 204);
  assert.equal((await call('GET', `/sessions/${sid}`, prof)).body.students[0].method, 'manual');
  await call('PUT', path, prof, { present: false });
  assert.equal((await call('GET', `/sessions/${sid}`, prof)).body.students[0].markedAt, null);
  const outsider = await student();
  assert.equal((await call('PUT', `/sessions/${sid}/students/${outsider.id}`, prof, { present: true })).status, 404);
});

test('roles are enforced and professors cannot see each other', async () => {
  const prof = await professor();
  const other = await professor();
  const s = await student();
  const c = await course(prof);
  const sid = await openSession(prof, c.id);
  for (const [method, path, token, status] of [
    ['GET', '/courses', null, 401],
    ['GET', '/courses', s.token, 403],
    ['GET', `/sessions/${sid}`, s.token, 403],
    ['GET', '/admin/overview', prof, 403],
    ['GET', '/student/history', prof, 403],
    ['GET', `/courses/${c.id}`, other, 404],
    ['GET', `/sessions/${sid}`, other, 404],
    ['POST', `/sessions/${sid}/close`, other, 404],
  ] as const) {
    assert.equal((await call(method, path, token)).status, status, `${method} ${path}`);
  }
});

test('professors wait for approval; disabling signs the user out', async () => {
  const a = await admin();
  const p = await register('professor');
  assert.equal(p.body.token, null);
  assert.equal((await login(p.body.user.matricule)).body.error.code, 'pending');
  const path = `/admin/users/${p.body.user.id}`;
  await call('PATCH', path, a.token, { status: 'active' });
  const { token } = (await login(p.body.user.matricule)).body;
  assert.equal((await call('GET', '/courses', token)).status, 200);
  await call('PATCH', path, a.token, { status: 'disabled' });
  assert.equal((await call('GET', '/courses', token)).status, 401);
  assert.equal((await call('PATCH', `/admin/users/${a.id}`, a.token, { status: 'disabled' })).status, 400);
});

test('registration and login are validated', async () => {
  assert.equal((await register('admin')).status, 400);
  const s = await student();
  assert.equal((await register('student', s.matricule.toLowerCase())).body.error.code, 'matricule_taken');
  assert.equal((await login(s.matricule.toLowerCase())).status, 200);
  for (let i = 0; i < 10; i++) assert.equal((await login(s.matricule, 'faux')).status, 401);
  assert.equal((await login(s.matricule)).status, 429);
  now += 15 * 60_000;
  assert.equal((await login(s.matricule)).status, 200);
  await call('POST', '/auth/logout', s.token);
  assert.equal((await call('GET', '/me', s.token)).status, 401);
});
