import Constants from 'expo-constants';

const PORT = 4000;

/** In development the API runs on the same computer as Expo, so its address is already known. */
function resolveBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/$/, '');
  const host =
    process.env.EXPO_OS === 'web'
      ? window.location.hostname
      : Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:${PORT}`;
}
const BASE_URL = resolveBaseUrl();
const TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let token: string | null = null;
let onUnauthenticated = () => {};

export function setToken(value: string | null) {
  token = value;
}
export function setUnauthenticatedHandler(handler: () => void) {
  onUnauthenticated = handler;
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const sentToken = token;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let status: number;
  let raw: string;
  try {
    const res = await fetch(BASE_URL + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(sentToken ? { Authorization: `Bearer ${sentToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    status = res.status;
    raw = await res.text();
  } catch {
    throw new ApiError('network', 'Serveur injoignable. Vérifiez votre connexion au réseau.');
  } finally {
    clearTimeout(timer);
  }

  if (status === 204) return undefined as T;
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new ApiError('bad_response', 'Réponse inattendue du serveur.');
  }
  if (status >= 400) {
    const code = data.error?.code ?? 'unknown';
    // Ignore a late answer that belongs to a session we already left.
    if (code === 'unauthenticated' && sentToken && sentToken === token) onUnauthenticated();
    throw new ApiError(code, data.error?.message ?? 'Une erreur est survenue.');
  }
  return data as T;
}

export const errorMessage = (e: unknown) =>
  e instanceof ApiError ? e.message : 'Une erreur est survenue.';

// ---------- Response types ----------

export type Role = 'student' | 'professor' | 'admin';
export interface User {
  id: number;
  role: Role;
  name: string;
  matricule: string;
  status: 'active' | 'pending' | 'disabled';
}
export interface StudentCourse {
  id: number;
  name: string;
  professor: string;
  sessions: number;
  attended: number;
}
export interface HistoryEntry {
  sessionId: number;
  courseId: number;
  course: string;
  startedAt: number;
  markedAt: number | null;
  status: 'present' | 'absent' | 'open';
}
export interface ScanResult {
  course: string;
  markedAt: number;
  alreadyMarked: boolean;
}
export interface ProfessorCourse {
  id: number;
  name: string;
  joinCode: string;
  students: number;
  sessions: number;
  openSessionId: number | null;
}
export interface CourseDetail {
  course: { id: number; name: string; joinCode: string };
  sessions: { id: number; startedAt: number; open: boolean; present: number }[];
  students: { id: number; name: string; matricule: string; sessions: number; attended: number }[];
}
export interface SessionStudent {
  id: number;
  name: string;
  matricule: string;
  markedAt: number | null;
  method: 'qr' | 'manual' | null;
}
export interface SessionDetail {
  id: number;
  courseId: number;
  course: string;
  startedAt: number;
  open: boolean;
  remainingMs: number;
  qr: string | null;
  qrRefreshMs: number;
  students: SessionStudent[];
}
export interface AdminOverview {
  users: User[];
  counts: { courses: number; sessions: number; attendances: number };
}
