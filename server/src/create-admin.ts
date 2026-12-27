// Usage: npm run create-admin -- <matricule> "<nom>"   (asks for the password)
import { createInterface } from 'node:readline/promises';
import { openDb } from './db.ts';
import { hashPassword } from './security.ts';

const [matricule, name] = process.argv.slice(2);
if (!matricule || !name) {
  console.error('Usage : npm run create-admin -- <matricule> "<nom>"');
  process.exit(1);
}
const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question('Mot de passe (8 caractères minimum, visible à la saisie) : ');
rl.close();
if (password.length < 8) {
  console.error('Mot de passe trop court.');
  process.exit(1);
}
openDb()
  .prepare(
    `INSERT INTO users (role, name, matricule, password_hash, status, created_at)
     VALUES ('admin', ?, ?, ?, 'active', ?)`,
  )
  .run(name, matricule, await hashPassword(password), Date.now());
console.log(`Administrateur ${matricule} créé.`);
