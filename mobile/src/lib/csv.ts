import type { SessionDetail } from './api';
import { formatTime } from './format';

function cell(value: string): string {
  // Names are typed by students: a leading = + - @ would run as a formula in Excel.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Semicolons and a byte order mark, so French Excel opens it with columns and accents intact. */
export function sessionCsv(session: SessionDetail): string {
  const rows = [
    ['Matricule', 'Nom', 'Statut', 'Heure', 'Méthode'],
    ...session.students.map((s) => [
      s.matricule,
      s.name,
      s.markedAt ? 'Présent' : 'Absent',
      s.markedAt ? formatTime(s.markedAt) : '',
      s.method === 'qr' ? 'QR code' : s.method === 'manual' ? 'Manuel' : '',
    ]),
  ];
  return '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
}
