// Demo data for development. Never run this on a server with real users:
// the password below is public.
import { DB_PATH, openDb } from './db.ts';
import { hashPassword, newJoinCode, newSecret } from './security.ts';

const DEMO_PASSWORD = 'presenza-demo';

const db = openDb();
if (db.prepare('SELECT 1 FROM users').get()) {
  console.error(`La base contient déjà des comptes. Supprimez-la d’abord pour repartir de zéro :\n${DB_PATH}`);
  process.exit(1);
}

const DAY = 24 * 3600_000;
const now = Date.now();
const hash = await hashPassword(DEMO_PASSWORD);

const addUser = (role: string, matricule: string, name: string, status = 'active') =>
  Number(
    db
      .prepare(
        `INSERT INTO users (role, name, matricule, password_hash, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(role, name, matricule, hash, status, now - 30 * DAY).lastInsertRowid,
  );

addUser('admin', 'ADMIN', 'Administration');
const prof = addUser('professor', 'PROF-001', 'Karim Benali');
addUser('professor', 'PROF-002', 'Nadia Cherif', 'pending');
const students = [
  addUser('student', 'ETU-001', 'Amine Haddad'),
  addUser('student', 'ETU-002', 'Lina Mansouri'),
  addUser('student', 'ETU-003', 'Yacine Belkacem'),
  addUser('student', 'ETU-004', 'Sara Toumi'),
];

['Développement mobile', 'Bases de données'].forEach((name, c) => {
  const course = Number(
    db
      .prepare('INSERT INTO courses (name, join_code, professor_id, created_at) VALUES (?, ?, ?, ?)')
      .run(name, newJoinCode(), prof, now - 30 * DAY).lastInsertRowid,
  );
  for (const s of students) {
    db.prepare('INSERT INTO enrollments VALUES (?, ?, ?)').run(course, s, now - 29 * DAY);
  }
  for (let week = 3; week >= 1; week--) {
    const start = now - week * 7 * DAY + c * DAY;
    const session = Number(
      db
        .prepare('INSERT INTO sessions (course_id, secret, started_at, ends_at) VALUES (?, ?, ?, ?)')
        .run(course, newSecret(), start, start + 15 * 60_000).lastInsertRowid,
    );
    students.forEach((s, i) => {
      if ((i + week + c) % 4 === 0) return; // someone is absent each week
      db.prepare(`INSERT INTO attendance VALUES (?, ?, ?, 'qr')`).run(session, s, start + (i + 1) * 20_000);
    });
  }
});

console.log('Données de démonstration créées. Comptes : ADMIN, PROF-001, ETU-001 à ETU-004.');
console.log('Le mot de passe commun est défini en haut de src/seed.ts.');
