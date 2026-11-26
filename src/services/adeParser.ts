export type CourseType = 'CM' | 'TD' | 'TP' | 'EXAM' | 'OTHER';

export interface CourseEvent {
  uid: string;
  subject: string;
  type: CourseType;
  startAt: string;
  endAt: string;
  location: string;
  teacher: string;
  adminNote: string | null;
  isAllDayPause: boolean;
  // Nouveaux champs pour le suivi des changements :
  changeStatus?: 'NONE' | 'MODIFIED' | 'CANCELLED';
  previousInfo?: string; // Ex: "Avant : 08:15 • Amphi 4"
}

// Convertit "20261120T071500Z" en Date JS valide (heure locale gérée automatiquement)
function parseIcsDate(icsDateStr: string): Date {
  const clean = icsDateStr.trim();
  const year = parseInt(clean.slice(0, 4), 10);
  const month = parseInt(clean.slice(4, 6), 10) - 1;
  const day = parseInt(clean.slice(6, 8), 10);
  const hour = parseInt(clean.slice(9, 11), 10) || 0;
  const minute = parseInt(clean.slice(11, 13), 10) || 0;
  const second = parseInt(clean.slice(13, 15), 10) || 0;

  if (clean.endsWith('Z')) {
    return new Date(Date.UTC(year, month, day, hour, minute, second));
  }
  return new Date(year, month, day, hour, minute, second);
}

export function parseAdeIcs(rawIcsText: string): CourseEvent[] {
  // 1. Déplier les lignes coupées selon la norme RFC 5545 (retour à la ligne + espace)
  const unfolded = rawIcsText.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const events: Record<string, string>[] = [];
  let currentEvent: Record<string, string> | null = null;

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      currentEvent = {};
    } else if (line === 'END:VEVENT' && currentEvent) {
      events.push(currentEvent);
      currentEvent = null;
    } else if (currentEvent) {
      const colonIndex = line.indexOf(':');
      if (colonIndex > -1) {
        // Garde uniquement le nom de la propriété avant d'éventuels paramètres (;TZID=...)
        const key = line.slice(0, colonIndex).split(';')[0].trim();
        const value = line.slice(colonIndex + 1);
        currentEvent[key] = value;
      }
    }
  }

  const courses: CourseEvent[] = events.map((ev) => {
    const rawSummary = (ev['SUMMARY'] || '').replace(/\\,/g, ',').trim();
    const rawLocation = (ev['LOCATION'] || '').replace(/\\,/g, ',').trim();
    const rawDescription = (ev['DESCRIPTION'] || '')
      .replace(/\\n/g, '\n')
      .replace(/\\,/g, ',');

    // 2. Détection du type de cours et nettoyage de la matière
    // 2. Détection du type de cours et nettoyage de la matière
    let type: CourseType = 'OTHER';
    let subject = rawSummary;

    if (/Contrôle_(Continu|Terminal)|\b(Examen|Partiel|DS|CC|CT)\b/i.test(subject)) {
      type = 'EXAM';
      subject = subject
        .replace(/^Contrôle_(Continu|Terminal)_/i, '')
        .replace(/_(CM|TD|TP)(?:_\s*Gr[A-Z0-9]+)?$/i, '')
        .trim();
    } else {
      // Passe 1 : Format avec underscore à la fin (ex: "Programmation_CM", "Maths_TD_GrB")
      const suffixMatch = subject.match(/^(.*?)\s*_(CM|TD|TP)(?:_\s*Gr[A-Z0-9]+)?$/i);
      if (suffixMatch) {
        subject = suffixMatch[1].trim();
        type = suffixMatch[2].toUpperCase() as CourseType;
      } else {
        // Passe 2 (Secours souple) : Attrape CM, TD ou TP même collés à un numéro ou un tiret (ex: TD1, TP2, TD-A)
        const flexMatch = subject.match(/(?:^|[^a-zA-ZÀ-ÿ])(CM|TD|TP)(?:[^a-zA-ZÀ-ÿ]|$)/i);
        if (flexMatch) {
          type = flexMatch[1].toUpperCase() as CourseType;
          // Nettoie si c'est au début ou à la fin (ex: "TD1 Droit" -> "Droit" ou "Maths TP2" -> "Maths")
          subject = subject
            .replace(/^(CM|TD|TP)\s*[0-9A-Z]?\s*[-:]?\s+/i, '')
            .replace(/\s*[-:]?\s*(CM|TD|TP)\s*[0-9A-Z]?$/i, '')
            .trim();
        } else if (/cours\s+magistral/i.test(subject)) {
          type = 'CM';
        } else if (/travaux\s+dirig[ée]s/i.test(subject)) {
          type = 'TD';
        } else if (/travaux\s+pratiques/i.test(subject)) {
          type = 'TP';
        }
      }
    }

    // 3. Extraction du prof et d'une éventuelle note admin
    const descLines = rawDescription
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('(Exported'));

    let teacher = '';
    if (descLines.length > 0) {
      const lastLine = descLines[descLines.length - 1];
      if (/^[A-ZÀ-Ÿ\s'-]+$/.test(lastLine)) {
        teacher = lastLine;
      }
    }

    let adminNote: string | null = null;
    if (descLines.length > 0) {
      const firstLine = descLines[0];
      const isGroupCode = /^[0-9][A-Z]_|^GR[A-Z0-9]/i.test(firstLine);
      if (!isGroupCode && firstLine !== teacher) {
        adminNote = firstLine;
      }
    }

    const location = rawLocation.replace(/,/g, ' • ').trim();

    return {
      uid: ev['UID'] || `${ev['DTSTART']}-${subject}`,
      subject,
      type,
      startAt: parseIcsDate(ev['DTSTART'] || '').toISOString(),
      endAt: parseIcsDate(ev['DTEND'] || '').toISOString(),
      location,
      teacher,
      adminNote,
      isAllDayPause: /Pause pédagogique/i.test(rawSummary),
    };
  });

  return courses
    .filter((c) => !c.isAllDayPause)
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
}