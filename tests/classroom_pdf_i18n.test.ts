import { describe, expect, it, vi } from 'vitest';
import { EphemeralClassroomSession, createPkceVerifier } from '../src/classroom/session';
import { exportDocumentToPdfBytes, parsePdfPageRange } from '../src/pdf/pdfService';
import { BoardStore } from '../src/engine/store';
import { TRANSLATIONS, t } from '../src/i18n/translations';
import { GUIDE_CONTENT } from '../src/ui/guideModal';

describe('Shared Smartboard Google Classroom Ephemeral Session Guard', () => {
  it('stores token only in RAM and auto-expires after 45-minute lesson window', () => {
    vi.useFakeTimers();
    const session = new EphemeralClassroomSession(45 * 60 * 1000);
    expect(session.isAuthenticated).toBe(false);

    session.setToken('ya29.secret-teacher-token', 'teacher@school.edu');
    expect(session.isAuthenticated).toBe(true);
    expect(session.accessToken).toBe('ya29.secret-teacher-token');
    expect(session.remainingMinutes).toBe(45);

    // Advance 46 minutes (end of class + recess)
    vi.advanceTimersByTime(46 * 60 * 1000);
    expect(session.isAuthenticated).toBe(false);
    expect(session.accessToken).toBeNull();
    expect(session.teacherEmail).toBeNull();
    vi.useRealTimers();
  });

  it('generates valid RFC 7636 PKCE verifier string', () => {
    const verifier = createPkceVerifier();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(/^[A-Za-z0-9\-._~]+$/.test(verifier)).toBe(true);
  });
});

describe('Vector Multi-Page PDF Export (Chalkboard & Print-Friendly modes)', () => {
  it('exports valid multi-page PDF bytes in both dark chalkboard and print-friendly modes', async () => {
    const store = new BoardStore();
    store.addElement({
      id: 's1',
      type: 'stroke',
      tool: 'pen',
      color: '#FFFFFF',
      size: 4,
      opacity: 1,
      points: [
        { x: 100, y: 120, pressure: 0.6 },
        { x: 260, y: 180, pressure: 0.7 },
        { x: 340, y: 150, pressure: 0.5 },
      ],
    });
    store.addPage();
    store.addElement({
      id: 'sh1',
      type: 'shape',
      shape: 'arrow',
      x1: 80,
      y1: 80,
      x2: 400,
      y2: 260,
      color: '#FACC15',
      size: 4,
    });
    store.addElement({
      id: 'txt1',
      type: 'text',
      x: 120,
      y: 300,
      text: 'F = m * a',
      color: '#FFFFFF',
      fontSize: 28,
    });

    const darkPdf = await exportDocumentToPdfBytes(store.doc, { printFriendlyWhite: false });
    const header = new TextDecoder().decode(darkPdf.slice(0, 5));
    expect(header).toBe('%PDF-');
    expect(darkPdf.byteLength).toBeGreaterThan(800);

    const lightPdf = await exportDocumentToPdfBytes(store.doc, { printFriendlyWhite: true });
    expect(new TextDecoder().decode(lightPdf.slice(0, 5))).toBe('%PDF-');
    expect(lightPdf.byteLength).toBeGreaterThan(800);
  });

  it('parses textbook PDF page ranges accurately (e.g. 45-48, comma lists, clamping)', () => {
    expect(parsePdfPageRange('45-48', 250)).toEqual([45, 46, 47, 48]);
    expect(parsePdfPageRange('3, 1, 7-9', 20)).toEqual([1, 3, 7, 8, 9]);
    expect(parsePdfPageRange('15-12', 14)).toEqual([12, 13, 14]);
    expect(parsePdfPageRange('', 5)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('OpenNode 4-Language Dictionary (RO / RU / EN / TR)', () => {
  it('provides complete translations across Romanian, Russian, English, and Turkish', () => {
    const roKeys = Object.keys(TRANSLATIONS.ro);
    expect(roKeys.length).toBeGreaterThan(25);
    for (const lang of ['ru', 'en', 'tr'] as const) {
      expect(Object.keys(TRANSLATIONS[lang]).sort()).toEqual(roKeys.sort());
      expect(t(lang, 'classroomSend').length).toBeGreaterThan(3);
      expect(GUIDE_CONTENT[lang].cards.basics).toHaveLength(3);
      expect(GUIDE_CONTENT[lang].cards.desktop).toHaveLength(3);
      expect(GUIDE_CONTENT[lang].cards.primary).toHaveLength(3);
      expect(GUIDE_CONTENT[lang].cards.classroom).toHaveLength(3);
    }
  });
});
