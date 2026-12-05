import AsyncStorage from '@react-native-async-storage/async-storage';
import { CourseEvent, parseAdeIcs } from './adeParser';
import { Platform } from 'react-native';


const COURSES_KEY = '@campus_tours_courses';
const ICS_URL_KEY = '@campus_tours_ics_url';
const ICS_URLS_KEY = '@campus_tours_ics_urls';

const TASKS_KEY = '@campus_tours_tasks';
const USER_NAME_KEY = '@campus_tours_user_name';

// Lit les URLs enregistrées, en migrant implicitement l'ancien réglage à une seule URL.
export async function getSavedUrls(): Promise<string[]> {
  const savedUrls = await AsyncStorage.getItem(ICS_URLS_KEY);
  if (savedUrls !== null) {
    const parsed: unknown = JSON.parse(savedUrls);
    if (!Array.isArray(parsed) || parsed.some((url) => typeof url !== 'string')) {
      throw new Error('Liste de calendriers enregistrée invalide');
    }
    return Array.from(new Set(parsed.map((url: string) => url.trim()).filter(Boolean)));
  }

  const legacyUrl = await AsyncStorage.getItem(ICS_URL_KEY);
  return legacyUrl?.trim() ? [legacyUrl.trim()] : [];
}

// Lit la première URL enregistrée, ou null si aucune n'est configurée
export async function getSavedUrl(): Promise<string | null> {
  return (await getSavedUrls())[0] ?? null;
}

// Enregistre une ou plusieurs URLs de calendriers ADE
export async function saveIcsUrls(urls: string[]): Promise<void> {
  const cleanUrls = Array.from(new Set(urls.map((url) => url.trim()).filter(Boolean)));
  if (cleanUrls.length === 0 || cleanUrls.some((url) => !url.startsWith('http'))) {
    throw new Error('Il faut enregistrer au moins un lien de calendrier valide');
  }

  await AsyncStorage.multiSet([
    [ICS_URLS_KEY, JSON.stringify(cleanUrls)],
    [ICS_URL_KEY, cleanUrls[0]],
  ]);
}

// Enregistre une seule URL de calendrier ADE (ancienne méthode)
export async function saveIcsUrl(url: string): Promise<void> {
  await saveIcsUrls([url]);
}

// Supprime toutes les données stockées localement (cours, tâches, URLs)
export async function clearAllData(): Promise<void> {
  await AsyncStorage.multiRemove([COURSES_KEY, ICS_URL_KEY, ICS_URLS_KEY]);
}

// Récupère les cours stockés localement (cache)
export async function getCachedCourses(): Promise<CourseEvent[]> {
  const json = await AsyncStorage.getItem(COURSES_KEY);
  return json ? JSON.parse(json) : [];
}

// Formate une date ISO en heure locale (ex: "08:15")
function formatHour(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

// Synchronise les cours depuis ADE et met à jour le cache local
export async function syncCoursesFromAde(): Promise<CourseEvent[]> {
  // Récupère toutes les URLs de calendriers enregistrées
  const urls = await getSavedUrls();
  if (urls.length === 0) throw new Error('Aucune URL configurée');

  // Utilise un Map pour éviter les doublons de cours (basé sur l'UID)
  const freshCoursesByUid = new Map<string, CourseEvent>();
  // Limite le nombre de téléchargements simultanés pour éviter de surcharger le réseau ou le serveur ADE
  const maxConcurrentDownloads = 3;

  // Télécharge les calendriers en parallèle, mais en limitant le nombre de téléchargements simultanés
  for (let index = 0; index < urls.length; index += maxConcurrentDownloads) {
    const batch = urls.slice(index, index + maxConcurrentDownloads);
    const calendarCourses = await Promise.all(
      batch.map(async (url) => {
        const response = await fetch(resolveUrl(url));
        if (!response.ok) throw new Error(`Erreur réseau ADE (${response.status})`);
        return parseAdeIcs(await response.text());
      })
    );
    calendarCourses.flat().forEach((course) => freshCoursesByUid.set(course.uid, course));
  }
  // Récupère les cours stockés localement pour comparaison
  const freshCourses = Array.from(freshCoursesByUid.values());
  const oldCourses = await getCachedCourses();

  // Map des anciens cours pour comparaison rapide en O(1)
  const oldMap = new Map<string, CourseEvent>();
  oldCourses.forEach((c) => oldMap.set(c.uid, c));

  const freshUids = new Set(freshCourses.map((c) => c.uid));
  const mergedCourses: CourseEvent[] = [];

  // 1. Détecter les modifications sur les cours existants
  for (const fresh of freshCourses) {
    const old = oldMap.get(fresh.uid);

    if (old) {
      const timeChanged = old.startAt !== fresh.startAt || old.endAt !== fresh.endAt;
      const roomChanged = old.location !== fresh.location;

      if (timeChanged || roomChanged) {
        fresh.changeStatus = 'MODIFIED';
        fresh.previousInfo = `Avant : ${formatHour(old.startAt)} • ${old.location || 'Sans salle'}`;
      } else {
        // Conserve le statut MODIFIED s'il avait déjà été détecté précédemment
        fresh.changeStatus = old.changeStatus || 'NONE';
        fresh.previousInfo = old.previousInfo;
      }
    } else {
      fresh.changeStatus = 'NONE';
    }

    mergedCourses.push(fresh);
  }

  // 2. Détecter les cours futurs qui ont disparu (annulés)
  const now = new Date();
  for (const old of oldCourses) {
    if (!freshUids.has(old.uid) && new Date(old.endAt) > now) {
      mergedCourses.push({
        ...old,
        changeStatus: 'CANCELLED',
      });
    }
  }

  mergedCourses.sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  await AsyncStorage.setItem(COURSES_KEY, JSON.stringify(mergedCourses));
  return mergedCourses;
}

// Formate une date ISO en heure locale (ex: "08:15")
// Gestion des tâches de l'étudiant
export interface StudentTask {
  id: string;
  title: string;
  subject: string;
  dueDate: string;          // Date d'échéance (ISO string)
  linkedCourseUid?: string; // Lien vers la séance précise dans ADE
  isCompleted: boolean;
}

// Récupère toutes les tâches stockées localement
export async function getTasks(): Promise<StudentTask[]> {
  const json = await AsyncStorage.getItem(TASKS_KEY);
  return json ? JSON.parse(json) : [];
}


// Ajoute une nouvelle tâche et retourne la liste mise à jour
export async function addTask(task: Omit<StudentTask, 'id' | 'isCompleted'>): Promise<StudentTask[]> {
  const tasks = await getTasks();
  const newTask: StudentTask = {
    ...task,
    id: Date.now().toString(),
    isCompleted: false,
  };
  const updated = [...tasks, newTask].sort(
    (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
  );
  await AsyncStorage.setItem(TASKS_KEY, JSON.stringify(updated));
  return updated;
}

// Bascule l'état d'une tâche (complétée / non complétée) et retourne la liste mise à jour
export async function toggleTask(id: string): Promise<StudentTask[]> {
  const tasks = await getTasks();
  const updated = tasks.map((t) => (t.id === id ? { ...t, isCompleted: !t.isCompleted } : t));
  await AsyncStorage.setItem(TASKS_KEY, JSON.stringify(updated));
  return updated;
}

// Supprime une tâche et retourne la liste mise à jour
export async function deleteTask(id: string): Promise<StudentTask[]> {
  const tasks = await getTasks();
  const updated = tasks.filter((t) => t.id !== id);
  await AsyncStorage.setItem(TASKS_KEY, JSON.stringify(updated));
  return updated;
}


// Sauvegarde du prenom de l'utilisateur pour personnalisation
export async function getUserName(): Promise<string> {
  const name = await AsyncStorage.getItem(USER_NAME_KEY);
  return name || '';
}

// Sauvegarde du prenom de l'utilisateur pour personnalisation
export async function saveUserName(name: string): Promise<void> {
  await AsyncStorage.setItem(USER_NAME_KEY, name.trim());
}

// Supprime le cache des cours stockés localement
export async function clearCachedCourses(): Promise<void> {
  await AsyncStorage.removeItem(COURSES_KEY);
}

// DEV ONLY
const BASE_PROXY = __DEV__ ? 'http://localhost:3001' : '';

export function resolveUrl(rawUrl: string): string {
  // Sur Android / iOS natif, on garde l'URL exacte telle qu'enregistrée
  if (Platform.OS !== 'web') {
    return rawUrl;
  }

  try {
    const parsed = new URL(rawUrl);

    // Gère n'importe quelle URL ADE (quelle que soit la promo ou les paramètres ?resources=...)
    if (parsed.hostname.includes('ade') && parsed.hostname.endsWith('univ-tours.fr')) {
      return `${BASE_PROXY}/proxy/ade${parsed.pathname}${parsed.search}`;
    }

    // Gère Zimbra
    if (parsed.hostname === 'webmailetuzimbra10.univ-tours.fr') {
      return `${BASE_PROXY}/proxy/zimbra${parsed.pathname}${parsed.search}`;
    }
  } catch {
    // Si l'URL est déjà un chemin relatif ou invalide, on la renvoie telle quelle
  }

  return rawUrl;
}