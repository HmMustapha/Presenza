import express, { type NextFunction, type Request, type Response } from 'express';
import type { Db } from './db.ts';
import {
  QR_WINDOW_MS,
  checkQr,
  hashPassword,
  hashToken,
  makeQr,
  newJoinCode,
  newSecret,
  parseQr,
  verifyPassword,
} from './security.ts';

type Role = 'student' | 'professor' | 'admin';
type Status = 'active' | 'pending' | 'disabled';
interface User {
  id: number;
  role: Role;
  name: string;
  matricule: string;
  status: Status;
}
interface Session {
  id: number;
  course_id: number;
  course_name: string;
  professor_id: number;
  secret: string;
  started_at: number;
  ends_at: number;
}

class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const TOKEN_TTL_MS = 30 * 24 * 3600_000;
const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 15 * 60_000;

function text(value: unknown, label: string, min: number, max: number): string {
  const s = typeof value === 'string' ? value.trim() : '';
  if (s.length < min || s.length > max) {
    throw new ApiError(400, 'invalid', `${label} : entre ${min} et ${max} caractères.`);
  }
  return s;
}

function password(value: unknown): string {
  if (typeof value !== 'string' || value.length < 8 || value.length > 200) {
    throw new ApiError(400, 'invalid', 'Le mot de passe doit contenir au moins 8 caractères.');
  }
  return value;
}

const isUniqueViolation = (e: unknown) =>
  e instanceof Error && e.message.includes('UNIQUE constraint failed');

export function createApp(db: Db, clock: () => number = Date.now) {
  const app = express();
  app.disable('x-powered-by');

  // The API uses bearer tokens, never cookies, so any origin may call it.
  // This is what lets the Expo web preview reach it.
  app.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
      'Cache-Control': 'no-store',
    });
    if (req.method === 'OPTIONS') res.sendStatus(204);
    else next();
  });
  app.use(express.json({ limit: '20kb' }));

  // ---------- Authentication ----------

  const publicUser = ({ id, role, name, matricule, status }: User) => ({
    id,
    role,
    name,
    matricule,
    status,
  });

  function issueToken(userId: number): string {
    const token = newSecret();
    const now = clock();
    db.prepare('DELETE FROM auth_tokens WHERE expires_at < ?').run(now);
    db.prepare('INSERT INTO auth_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
      hashToken(token),
      userId,
      now + TOKEN_TTL_MS,
    );
    return token;
  }

  const bearer = (req: Request) => req.get('authorization')?.replace(/^Bearer /, '') ?? '';

  /** Requires a signed-in, active account, with one of the given roles when any are listed. */
  const auth =
    (...roles: Role[]) =>
    (req: Request, res: Response, next: NextFunction) => {
      const user = db
        .prepare(
          `SELECT u.id, u.role, u.name, u.matricule, u.status
             FROM auth_tokens t JOIN users u ON u.id = t.user_id
            WHERE t.token_hash = ? AND t.expires_at > ?`,
        )
        .get(hashToken(bearer(req)), clock()) as User | undefined;
      if (!user || user.status !== 'active') {
        throw new ApiError(401, 'unauthenticated', 'Votre session a expiré. Reconnectez-vous.');
      }
      if (roles.length > 0 && !roles.includes(user.role)) {
        throw new ApiError(403, 'forbidden', 'Action non autorisée pour votre compte.');
      }
      res.locals.user = user;
      next();
    };
  const me = (res: Response) => res.locals.user as User;

  const loginFailures = new Map<string, { count: number; resetAt: number }>();

  app.post('/auth/register', async (req, res) => {
    const role = req.body?.role;
    if (role !== 'student' && role !== 'professor') {
      throw new ApiError(400, 'invalid', 'Choisissez Étudiant ou Enseignant.');
    }
    const name = text(req.body.name, 'Nom complet', 2, 80);
    const matricule = text(req.body.matricule, 'Matricule', 3, 30);
    const hash = await hashPassword(password(req.body.password));
    // Anyone can claim to be a professor, so an administrator has to confirm it.
    const status: Status = role === 'professor' ? 'pending' : 'active';
    let id: number;
    try {
      id = Number(
        db
          .prepare(
            `INSERT INTO users (role, name, matricule, password_hash, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .run(role, name, matricule, hash, status, clock()).lastInsertRowid,
      );
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ApiError(409, 'matricule_taken', 'Ce matricule a déjà un compte.');
      }
      throw e;
    }
    const user: User = { id, role, name, matricule, status };
    res
      .status(201)
      .json({ user: publicUser(user), token: status === 'active' ? issueToken(id) : null });
  });

  app.post('/auth/login', async (req, res) => {
    const matricule = typeof req.body?.matricule === 'string' ? req.body.matricule.trim() : '';
    const pw = typeof req.body?.password === 'string' ? req.body.password : '';
    const now = clock();
    const key = matricule.toLowerCase().slice(0, 30);
    for (const [k, f] of loginFailures) if (f.resetAt <= now) loginFailures.delete(k);
    const failures = loginFailures.get(key) ?? { count: 0, resetAt: now + LOGIN_WINDOW_MS };
    if (failures.count >= LOGIN_LIMIT) {
      throw new ApiError(429, 'too_many_attempts', 'Trop de tentatives. Réessayez dans 15 minutes.');
    }
    // Counted before the slow password check, so parallel guesses cannot slip past the limit.
    failures.count++;
    loginFailures.set(key, failures);

    const user = db.prepare('SELECT * FROM users WHERE matricule = ?').get(matricule) as
      | (User & { password_hash: string })
      | undefined;
    if (!user || !(await verifyPassword(pw, user.password_hash))) {
      throw new ApiError(401, 'bad_credentials', 'Matricule ou mot de passe incorrect.');
    }
    loginFailures.delete(key);
    if (user.status === 'pending') {
      throw new ApiError(
        403,
        'pending',
        'Votre compte enseignant attend la validation d’un administrateur.',
      );
    }
    if (user.status === 'disabled') {
      throw new ApiError(403, 'disabled', 'Ce compte a été désactivé.');
    }
    res.json({ user: publicUser(user), token: issueToken(user.id) });
  });

  app.post('/auth/logout', auth(), (req, res) => {
    db.prepare('DELETE FROM auth_tokens WHERE token_hash = ?').run(hashToken(bearer(req)));
    res.sendStatus(204);
  });

  app.get('/me', auth(), (_req, res) => {
    res.json({ user: publicUser(me(res)) });
  });

  // ---------- Student ----------

  app.get('/student/courses', auth('student'), (_req, res) => {
    const courses = db
      .prepare(
        `SELECT c.id, c.name, p.name AS professor,
                COUNT(CASE WHEN s.ends_at <= ? OR a.session_id IS NOT NULL THEN 1 END) AS sessions,
                COUNT(a.session_id) AS attended
           FROM enrollments e
           JOIN courses c ON c.id = e.course_id
           JOIN users p ON p.id = c.professor_id
           LEFT JOIN sessions s ON s.course_id = c.id AND s.ends_at > e.enrolled_at
           LEFT JOIN attendance a ON a.session_id = s.id AND a.student_id = e.student_id
          WHERE e.student_id = ?
          GROUP BY c.id ORDER BY c.name`,
      )
      .all(clock(), me(res).id);
    res.json({ courses });
  });

  app.post('/student/courses', auth('student'), (req, res) => {
    const code = text(req.body?.code, 'Code du cours', 6, 6).toUpperCase();
    const course = db.prepare('SELECT id, name FROM courses WHERE join_code = ?').get(code);
    if (!course) throw new ApiError(404, 'unknown_course', 'Aucun cours ne correspond à ce code.');
    db.prepare(
      'INSERT OR IGNORE INTO enrollments (course_id, student_id, enrolled_at) VALUES (?, ?, ?)',
    ).run(course.id, me(res).id, clock());
    res.status(201).json({ course });
  });

  /** Every session since the student joined each course: present, absent, or still open. */
  app.get('/student/history', auth('student'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT s.id, c.id AS course_id, c.name AS course, s.started_at, s.ends_at, a.marked_at
           FROM enrollments e
           JOIN courses c ON c.id = e.course_id
           JOIN sessions s ON s.course_id = c.id AND s.ends_at > e.enrolled_at
           LEFT JOIN attendance a ON a.session_id = s.id AND a.student_id = e.student_id
          WHERE e.student_id = ?
          ORDER BY s.started_at DESC, s.id DESC`,
      )
      .all(me(res).id) as {
      id: number;
      course_id: number;
      course: string;
      started_at: number;
      ends_at: number;
      marked_at: number | null;
    }[];
    const now = clock();
    res.json({
      history: rows.map((r) => ({
        sessionId: r.id,
        courseId: r.course_id,
        course: r.course,
        startedAt: r.started_at,
        markedAt: r.marked_at,
        status: r.marked_at ? 'present' : r.ends_at > now ? 'open' : 'absent',
      })),
    });
  });

  app.post('/attendance/scan', auth('student'), (req, res) => {
    const qr = parseQr(typeof req.body?.qr === 'string' ? req.body.qr : '');
    if (!qr) {
      throw new ApiError(400, 'not_presenza', 'Ce QR code n’est pas un code de présence Presenza.');
    }
    const now = clock();
    const session = findSession(qr.sessionId);
    const check = session ? checkQr(qr, session.secret, now) : 'invalid';
    if (!session || check === 'invalid') {
      throw new ApiError(400, 'invalid_qr', 'Ce QR code n’est pas valide.');
    }
    if (session.ends_at <= now) {
      throw new ApiError(410, 'session_closed', 'Cette séance est terminée.');
    }
    if (check === 'expired') {
      throw new ApiError(410, 'expired_qr', 'Ce QR code a expiré. Scannez celui affiché en ce moment.');
    }
    const studentId = me(res).id;
    if (!isEnrolled(session.course_id, studentId)) {
      throw new ApiError(
        403,
        'not_enrolled',
        `Vous n’êtes pas inscrit au cours «\u00a0${session.course_name}\u00a0». Demandez son code à l’enseignant.`,
      );
    }
    const { changes } = db
      .prepare(
        `INSERT OR IGNORE INTO attendance (session_id, student_id, marked_at, method)
         VALUES (?, ?, ?, 'qr')`,
      )
      .run(session.id, studentId, now);
    const { marked_at } = db
      .prepare('SELECT marked_at FROM attendance WHERE session_id = ? AND student_id = ?')
      .get(session.id, studentId) as { marked_at: number };
    res.json({ course: session.course_name, markedAt: marked_at, alreadyMarked: changes === 0 });
  });

  // ---------- Professor ----------

  function findSession(id: number): Session | undefined {
    return db
      .prepare(
        `SELECT s.*, c.name AS course_name, c.professor_id
           FROM sessions s JOIN courses c ON c.id = s.course_id WHERE s.id = ?`,
      )
      .get(id) as Session | undefined;
  }

  const isEnrolled = (courseId: number, studentId: number) =>
    db
      .prepare('SELECT 1 FROM enrollments WHERE course_id = ? AND student_id = ?')
      .get(courseId, studentId) !== undefined;

  // Someone else's course answers exactly like a missing one.
  function ownCourse(req: Request, res: Response) {
    const course = db
      .prepare('SELECT id, name, join_code AS joinCode FROM courses WHERE id = ? AND professor_id = ?')
      .get(Number(req.params.id) || 0, me(res).id) as
      | { id: number; name: string; joinCode: string }
      | undefined;
    if (!course) throw new ApiError(404, 'not_found', 'Cours introuvable.');
    return course;
  }

  function ownSession(req: Request, res: Response) {
    const session = findSession(Number(req.params.id) || 0);
    if (!session || session.professor_id !== me(res).id) {
      throw new ApiError(404, 'not_found', 'Séance introuvable.');
    }
    return session;
  }

  app.get('/courses', auth('professor'), (_req, res) => {
    const courses = db
      .prepare(
        `SELECT c.id, c.name, c.join_code AS joinCode,
                (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS students,
                (SELECT COUNT(*) FROM sessions s WHERE s.course_id = c.id) AS sessions,
                (SELECT s.id FROM sessions s WHERE s.course_id = c.id AND s.ends_at > ?
                  ORDER BY s.id DESC LIMIT 1) AS openSessionId
           FROM courses c WHERE c.professor_id = ? ORDER BY c.name`,
      )
      .all(clock(), me(res).id);
    res.json({ courses });
  });

  app.post('/courses', auth('professor'), (req, res) => {
    const name = text(req.body?.name, 'Nom du cours', 2, 80);
    for (let attempt = 0; ; attempt++) {
      try {
        const { lastInsertRowid } = db
          .prepare(
            'INSERT INTO courses (name, join_code, professor_id, created_at) VALUES (?, ?, ?, ?)',
          )
          .run(name, newJoinCode(), me(res).id, clock());
        res.status(201).json({ id: Number(lastInsertRowid) });
        return;
      } catch (e) {
        if (!isUniqueViolation(e) || attempt === 4) throw e;
      }
    }
  });

  app.get('/courses/:id', auth('professor'), (req, res) => {
    const course = ownCourse(req, res);
    const now = clock();
    const sessions = (
      db
        .prepare(
          `SELECT s.id, s.started_at, s.ends_at,
                  (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) AS present
             FROM sessions s WHERE s.course_id = ? ORDER BY s.started_at DESC, s.id DESC`,
        )
        .all(course.id) as { id: number; started_at: number; ends_at: number; present: number }[]
    ).map((s) => ({
      id: s.id,
      startedAt: s.started_at,
      open: s.ends_at > now,
      present: s.present,
    }));
    const students = db
      .prepare(
        `SELECT u.id, u.name, u.matricule,
                COUNT(CASE WHEN s.ends_at <= ? OR a.session_id IS NOT NULL THEN 1 END) AS sessions,
                COUNT(a.session_id) AS attended
           FROM enrollments e
           JOIN users u ON u.id = e.student_id
           LEFT JOIN sessions s ON s.course_id = e.course_id AND s.ends_at > e.enrolled_at
           LEFT JOIN attendance a ON a.session_id = s.id AND a.student_id = u.id
          WHERE e.course_id = ? GROUP BY u.id ORDER BY u.name`,
      )
      .all(clock(), course.id);
    res.json({ course, sessions, students });
  });

  app.post('/courses/:id/sessions', auth('professor'), (req, res) => {
    const course = ownCourse(req, res);
    const minutes = Number(req.body?.minutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) {
      throw new ApiError(400, 'invalid', 'La durée doit être comprise entre 1 et 240 minutes.');
    }
    const now = clock();
    const open = db
      .prepare('SELECT id FROM sessions WHERE course_id = ? AND ends_at > ?')
      .get(course.id, now) as { id: number } | undefined;
    // A double tap must not open two sessions, or everyone would be absent from one of them.
    if (open) {
      res.json({ id: open.id });
      return;
    }
    const { lastInsertRowid } = db
      .prepare('INSERT INTO sessions (course_id, secret, started_at, ends_at) VALUES (?, ?, ?, ?)')
      .run(course.id, newSecret(), now, now + minutes * 60_000);
    res.status(201).json({ id: Number(lastInsertRowid) });
  });

  app.get('/sessions/:id', auth('professor'), (req, res) => {
    const session = ownSession(req, res);
    const now = clock();
    const open = session.ends_at > now;
    const students = db
      .prepare(
        `SELECT u.id, u.name, u.matricule, a.marked_at AS markedAt, a.method
           FROM enrollments e
           JOIN users u ON u.id = e.student_id
           LEFT JOIN attendance a ON a.session_id = ? AND a.student_id = u.id
          WHERE e.course_id = ? AND (e.enrolled_at < ? OR a.session_id IS NOT NULL)
          ORDER BY u.name`,
      )
      .all(session.id, session.course_id, session.ends_at);
    res.json({
      id: session.id,
      courseId: session.course_id,
      course: session.course_name,
      startedAt: session.started_at,
      open,
      // Durations, not timestamps: the phone's clock may be wrong.
      remainingMs: Math.max(0, session.ends_at - now),
      qr: open ? makeQr(session.id, session.secret, now) : null,
      qrRefreshMs: QR_WINDOW_MS - (now % QR_WINDOW_MS),
      students,
    });
  });

  app.post('/sessions/:id/close', auth('professor'), (req, res) => {
    const session = ownSession(req, res);
    const now = clock();
    db.prepare('UPDATE sessions SET ends_at = ? WHERE id = ? AND ends_at > ?').run(
      now,
      session.id,
      now,
    );
    res.sendStatus(204);
  });

  /** Manual correction, for a student whose phone is missing or out of battery. */
  app.put('/sessions/:id/students/:studentId', auth('professor'), (req, res) => {
    const session = ownSession(req, res);
    const studentId = Number(req.params.studentId) || 0;
    if (typeof req.body?.present !== 'boolean') {
      throw new ApiError(400, 'invalid', 'Statut de présence manquant.');
    }
    if (!isEnrolled(session.course_id, studentId)) {
      throw new ApiError(404, 'not_found', 'Étudiant introuvable dans ce cours.');
    }
    if (req.body.present) {
      db.prepare(
        `INSERT OR IGNORE INTO attendance (session_id, student_id, marked_at, method)
         VALUES (?, ?, ?, 'manual')`,
      ).run(session.id, studentId, clock());
    } else {
      db.prepare('DELETE FROM attendance WHERE session_id = ? AND student_id = ?').run(
        session.id,
        studentId,
      );
    }
    res.sendStatus(204);
  });

  // ---------- Administrator ----------

  app.get('/admin/overview', auth('admin'), (_req, res) => {
    const users = db
      .prepare(
        `SELECT id, role, name, matricule, status FROM users
          ORDER BY status = 'pending' DESC, name`,
      )
      .all();
    const counts = db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM courses) AS courses,
                (SELECT COUNT(*) FROM sessions) AS sessions,
                (SELECT COUNT(*) FROM attendance) AS attendances`,
      )
      .get();
    res.json({ users, counts });
  });

  app.patch('/admin/users/:id', auth('admin'), (req, res) => {
    const id = Number(req.params.id) || 0;
    const status = req.body?.status;
    if (status !== 'active' && status !== 'disabled') {
      throw new ApiError(400, 'invalid', 'Statut inconnu.');
    }
    // Otherwise the last administrator could lock everyone out.
    if (id === me(res).id) {
      throw new ApiError(400, 'self', 'Vous ne pouvez pas modifier votre propre compte.');
    }
    const { changes } = db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
    if (changes === 0) throw new ApiError(404, 'not_found', 'Utilisateur introuvable.');
    if (status === 'disabled') db.prepare('DELETE FROM auth_tokens WHERE user_id = ?').run(id);
    res.sendStatus(204);
  });

  // ---------- Errors ----------

  app.use(() => {
    throw new ApiError(404, 'not_found', 'Ressource introuvable.');
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message } });
      return;
    }
    const status = (err as { status?: number }).status;
    if (status && status >= 400 && status < 500) {
      res.status(status).json({ error: { code: 'bad_request', message: 'Requête invalide.' } });
      return;
    }
    console.error(err);
    res.status(500).json({ error: { code: 'server_error', message: 'Erreur du serveur.' } });
  });

  return app;
}
