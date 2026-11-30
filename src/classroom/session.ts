const DEFAULT_LESSON_TTL_MS = 45 * 60 * 1000;

export interface ClassroomCourse {
  id: string;
  name: string;
  section?: string;
}

export class EphemeralClassroomSession {
  private token: string | null = null;
  private email: string | null = null;
  private expiresAt = 0;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();

  constructor(private readonly ttlMs: number = DEFAULT_LESSON_TTL_MS) {}

  get isAuthenticated(): boolean {
    if (!this.token) return false;
    if (Date.now() >= this.expiresAt) {
      this.logout();
      return false;
    }
    return true;
  }

  get accessToken(): string | null {
    return this.isAuthenticated ? this.token : null;
  }

  get teacherEmail(): string | null {
    return this.isAuthenticated ? this.email : null;
  }

  get remainingMinutes(): number {
    if (!this.isAuthenticated) return 0;
    return Math.max(1, Math.ceil((this.expiresAt - Date.now()) / 60_000));
  }

  setToken(token: string, email: string | null = null): void {
    if (this.timerId) clearTimeout(this.timerId);
    this.token = token;
    this.email = email;
    this.expiresAt = Date.now() + this.ttlMs;
    this.timerId = setTimeout(() => this.logout(), this.ttlMs);
    this.emit();
  }

  logout(): void {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    const hadToken = this.token !== null;
    this.token = null;
    this.email = null;
    this.expiresAt = 0;
    if (hadToken) this.emit();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}

export function createPkceVerifier(length = 64): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const random = new Uint8Array(length);
  crypto.getRandomValues(random);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[random[i] % chars.length];
  }
  return out;
}

export async function createPkceChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function fetchActiveCourses(accessToken: string): Promise<ClassroomCourse[]> {
  const resp = await fetch(
    'https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&teacherId=me&pageSize=30',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!resp.ok) {
    throw new Error(`Google Classroom API error (${resp.status})`);
  }
  const json = (await resp.json()) as { courses?: ClassroomCourse[] };
  return json.courses ?? [];
}

export async function publishPdfToClassroom(
  accessToken: string,
  courseId: string,
  fileName: string,
  title: string,
  pdfBytes: Uint8Array,
): Promise<string> {
  // 1. Upload lesson PDF to teacher's Google Drive (drive.file narrow scope)
  const boundary = `opennode_${Date.now().toString(16)}`;
  const metaPart = JSON.stringify({ name: fileName, mimeType: 'application/pdf' });
  const enc = new TextEncoder();
  const prefix = enc.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metaPart}\r\n--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`,
  );
  const suffix = enc.encode(`\r\n--${boundary}--`);
  const body = new Uint8Array(prefix.byteLength + pdfBytes.byteLength + suffix.byteLength);
  body.set(prefix, 0);
  body.set(pdfBytes, prefix.byteLength);
  body.set(suffix, prefix.byteLength + pdfBytes.byteLength);

  const driveResp = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );
  if (!driveResp.ok) {
    throw new Error(`Google Drive upload failed (${driveResp.status})`);
  }
  const driveFile = (await driveResp.json()) as { id: string; webViewLink?: string };

  // 2. Attach Drive PDF as published CourseWorkMaterial in Google Classroom
  const matResp = await fetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWorkMaterials`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title,
        state: 'PUBLISHED',
        materials: [{ driveFile: { driveFile: { id: driveFile.id, title: fileName } } }],
      }),
    },
  );

  if (!matResp.ok) {
    throw new Error(`Classroom material publish failed (${matResp.status})`);
  }
  const matJson = (await matResp.json()) as { alternateLink?: string };
  return matJson.alternateLink ?? 'https://classroom.google.com';
}
