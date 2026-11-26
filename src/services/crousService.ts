import AsyncStorage from '@react-native-async-storage/async-storage';

const FAVORITE_RU_KEY = '@campus_tours_fav_ru';
const CACHED_MENUS_KEY = '@campus_tours_cached_menus_v3';

const CROUSTILLANT_API = 'https://api.croustillant.menu/v1';

export type CrowdLevel = 'FLUID' | 'MODERATE' | 'BUSY' | 'FULL' | 'CLOSED';

export interface CrowdInfo {
  level: CrowdLevel;
  label: string;
  waitMinutes: string;
  color: string;
  bg: string;
}

export interface MenuStand {
  name: string;
  dishes: string[];
}

export interface CampusRestaurant {
  id: string;
  code: number;
  name: string;
  campus: string;
  openHour: number;
  closeHour: number;
  hoursLabel: string;
  isOpenApi: boolean;
  openDaysMidi?: Record<number, boolean>; // 0=Dim, 1=Lun, ..., 6=Sam (extrait de jours_ouvert)
  standsToday: MenuStand[];
  standsTomorrow: MenuStand[];
}

export const CROWD_CONFIG: Record<CrowdLevel, CrowdInfo> = {
  FLUID: {
    level: 'FLUID',
    label: 'Fluide',
    waitMinutes: '< 10 min',
    color: '#16A34A',
    bg: '#DCFCE7',
  },
  MODERATE: {
    level: 'MODERATE',
    label: 'Modéré',
    waitMinutes: '10 - 20 min',
    color: '#CA8A04',
    bg: '#FEF9C3',
  },
  BUSY: {
    level: 'BUSY',
    label: 'Dense',
    waitMinutes: '20 - 30 min',
    color: '#EA580C',
    bg: '#FFEDD5',
  },
  FULL: {
    level: 'FULL',
    label: 'Saturé',
    waitMinutes: '+ 30 min',
    color: '#DC2626',
    bg: '#FEE2E2',
  },
  CLOSED: {
    level: 'CLOSED',
    label: 'Fermé',
    waitMinutes: 'Fermé',
    color: '#64748B',
    bg: '#F1F5F9',
  },
};

export const DEFAULT_TOURS_RESTAURANTS: CampusRestaurant[] = [
  {
    id: 'ru-773',
    code: 773,
    name: 'RU Oury Gatelmand',
    campus: 'Deux-Lions • Polytech / Droit',
    openHour: 11.33,
    closeHour: 13.5,
    hoursLabel: '11h20 - 13h30',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-772',
    code: 772,
    name: "La K'fet (Deux-Lions)",
    campus: 'Deux-Lions • 55 av. Jean Portalis',
    openHour: 11.25,
    closeHour: 14.0,
    hoursLabel: '11h15 - 14h00 (Ven. 13h30)',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-778',
    code: 778,
    name: 'RU Grandmont',
    campus: 'Sciences / Pharmacie',
    openHour: 11.33,
    closeHour: 13.5,
    hoursLabel: '11h20 - 13h30',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-771',
    code: 771,
    name: 'Cafétéria MDE (Grandmont)',
    campus: 'Parc Grandmont • Av. d’Arsonval',
    openHour: 11.25,
    closeHour: 14.0,
    hoursLabel: '11h15 - 14h00',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-770',
    code: 770,
    name: 'Brasserie de Grandmont',
    campus: 'Parc Grandmont • Av. Monge',
    openHour: 11.33,
    closeHour: 13.5,
    hoursLabel: '11h20 - 13h30',
    isOpenApi: false,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-766',
    code: 766,
    name: 'RU des Tanneurs',
    campus: 'Lettres & Langues (Centre)',
    openHour: 11.33,
    closeHour: 13.5,
    hoursLabel: '11h20 - 13h30',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-765',
    code: 765,
    name: 'Cafétéria des Tanneurs',
    campus: 'Rue des Tanneurs',
    openHour: 11.5,
    closeHour: 14.0,
    hoursLabel: '7h30 - 15h30',
    isOpenApi: false,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-769',
    code: 769,
    name: 'RU Tonnellé',
    campus: 'Médecine • 8 bis bd Tonnellé',
    openHour: 11.25,
    closeHour: 13.75,
    hoursLabel: '11h15 - 13h45',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-763',
    code: 763,
    name: 'Cafétéria de Médecine',
    campus: 'Médecine • 8 bis bd Tonnellé',
    openHour: 11.0,
    closeHour: 15.5,
    hoursLabel: '7h30 - 15h30',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-767',
    code: 767,
    name: "RU du Plat d'étain",
    campus: 'Plat d’Étain / Administration',
    openHour: 11.5,
    closeHour: 13.5,
    hoursLabel: '11h30 - 13h30',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-775',
    code: 775,
    name: 'RU St Symphorien',
    campus: 'Tours Nord • Pont Volant',
    openHour: 11.5,
    closeHour: 13.5,
    hoursLabel: '11h30 - 13h30',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-774',
    code: 774,
    name: 'Cafétéria St Symphorien',
    campus: 'Tours Nord • Pont Volant',
    openHour: 11.25,
    closeHour: 14.0,
    hoursLabel: '11h15 - 14h00',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
  {
    id: 'ru-776',
    code: 776,
    name: 'Cafétéria La Riche',
    campus: 'La Riche • 45 rue de la Parmentière',
    openHour: 11.0,
    closeHour: 15.5,
    hoursLabel: '7h30 - 15h30',
    isOpenApi: true,
    standsToday: [],
    standsTomorrow: [],
  },
];

function getDateParam(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${d}-${m}-${y}`;
}

const SECTION_HEADERS = [
  'plat du jour',
  'poisson',
  'plat vegetarien',
  'plat végétarien',
  'grillades',
  'pates',
  'pâtes',
  'pizza',
  'entree',
  'entrée',
  'dessert',
];

function parseCroustillantCategories(categories: any[]): MenuStand[] {
  const standsMap: Record<string, string[]> = {};

  const addDish = (section: string, dish: string) => {
    if (!standsMap[section]) standsMap[section] = [];
    if (!standsMap[section].includes(dish)) {
      standsMap[section].push(dish);
    }
  };

  for (const cat of categories) {
    if (!Array.isArray(cat.plats)) continue;

    let currentSection =
      cat.libelle && cat.libelle.toLowerCase() !== 'dejeuner-ru'
        ? cat.libelle
        : 'Plats du jour';

    for (const p of cat.plats) {
      const label = (p.libelle || '').trim();
      if (!label) continue;

      const lower = label.toLowerCase();

      if (SECTION_HEADERS.includes(lower)) {
        currentSection = lower === 'plat vegetarien' ? 'Plat végétarien' : label;
        continue;
      }

      if (p.analyse?.type === 'ACCOMPAGNEMENT') {
        addDish('Accompagnements', label);
      } else {
        addDish(currentSection, label);
      }
    }
  }

  return Object.entries(standsMap)
    .map(([name, dishes]) => ({ name, dishes }))
    .filter((s) => s.dishes.length > 0);
}

async function fetchMenuForDate(code: number, dateStr: string): Promise<MenuStand[]> {
  try {
    const res = await fetch(`${CROUSTILLANT_API}/restaurants/${code}/menu/${dateStr}`);
    if (!res.ok) return [];
    const json = await res.json();
    const data = json.data;
    const repasMidi =
      data?.repas?.find((r: any) => r.type?.toLowerCase() === 'midi') || data?.repas?.[0];

    if (!repasMidi || !Array.isArray(repasMidi.categories)) return [];
    return parseCroustillantCategories(repasMidi.categories);
  } catch {
    return [];
  }
}

export async function getCachedRestaurants(): Promise<CampusRestaurant[]> {
  const json = await AsyncStorage.getItem(CACHED_MENUS_KEY);
  return json ? JSON.parse(json) : DEFAULT_TOURS_RESTAURANTS;
}

const DAY_NAME_TO_INDEX: Record<string, number> = {
  dimanche: 0,
  lundi: 1,
  mardi: 2,
  mercredi: 3,
  jeudi: 4,
  vendredi: 5,
  samedi: 6,
};

// Parse le champ "jours_ouvert" de l'API pour savoir exactement quels jours le service du midi est ouvert
function parseOpenDaysMidi(joursOuvert: any[]): Record<number, boolean> | undefined {
  if (!Array.isArray(joursOuvert)) return undefined;
  const map: Record<number, boolean> = {};
  for (const entry of joursOuvert) {
    const dayIdx = DAY_NAME_TO_INDEX[entry.jour?.toLowerCase()];
    if (dayIdx !== undefined) {
      map[dayIdx] = Boolean(entry.ouverture?.midi);
    }
  }
  return map;
}

// Parse le champ stringifié "horaires" de l'API (ex: '["Ouvert du lundi au vendredi de 11h20 à 13h30"]')
function parseApiSchedule(
  rawHoraires: string | null,
  fallbackOpen: number,
  fallbackClose: number,
  fallbackLabel: string
) {
  if (!rawHoraires) {
    return { openHour: fallbackOpen, closeHour: fallbackClose, hoursLabel: fallbackLabel };
  }

  try {
    const parsed = JSON.parse(rawHoraires);
    const lines: string[] = Array.isArray(parsed) ? parsed : [String(parsed)];
    const fullText = lines.join(' • ');

    // Recherche toutes les plages horaires du type "11h20 à 13h30" ou "11h15 à 14h00"
    const timeMatches = [...fullText.matchAll(/(\d{1,2})h(\d{2})?\s*(?:à|-)\s*(\d{1,2})h(\d{2})?/gi)];

    if (timeMatches.length > 0) {
      // Si plusieurs créneaux (ex: matin 7h30-10h15 puis midi 11h15-14h00), on prend celui du midi (>= 10h30)
      const lunchMatch =
        timeMatches.find((m) => parseInt(m[1], 10) >= 10) || timeMatches[timeMatches.length - 1];

      const startH = parseInt(lunchMatch[1], 10);
      const startM = parseInt(lunchMatch[2] || '0', 10);
      const endH = parseInt(lunchMatch[3], 10);
      const endM = parseInt(lunchMatch[4] || '0', 10);

      const label = `${String(startH).padStart(2, '0')}h${String(startM).padStart(2, '0')} - ${String(endH).padStart(2, '0')}h${String(endM).padStart(2, '0')}`;

      return {
        openHour: startH + startM / 60,
        closeHour: endH + endM / 60,
        hoursLabel: label,
      };
    }

    return {
      openHour: fallbackOpen,
      closeHour: fallbackClose,
      hoursLabel: lines[0] || fallbackLabel,
    };
  } catch {
    return { openHour: fallbackOpen, closeHour: fallbackClose, hoursLabel: fallbackLabel };
  }
}

export async function syncRestaurantsMenus(): Promise<CampusRestaurant[]> {
  const baseList = await getCachedRestaurants();
  const todayStr = getDateParam(0);
  const tomorrowStr = getDateParam(1);

  try {
    // 1. Récupère les infos complètes (statut, jours_ouvert, horaires) depuis l'API
    const apiInfoMap: Record<number, any> = {};
    const listRes = await fetch(`${CROUSTILLANT_API}/regions/21/restaurants`);
    if (listRes.ok) {
      const listJson = await listRes.json();
      if (listJson.success && Array.isArray(listJson.data)) {
        for (const item of listJson.data) {
          if (item.zone === 'Tours') {
            apiInfoMap[item.code] = item;
          }
        }
      }
    }

    // 2. Met à jour chaque RU avec les horaires officiels + les menus du jour et de demain
    const updatedList = await Promise.all(
      baseList.map(async (ru) => {
        const apiItem = apiInfoMap[ru.code];
        const isOpenApi = apiItem ? Boolean(apiItem.ouvert) : ru.isOpenApi;
        const openDaysMidi = apiItem ? parseOpenDaysMidi(apiItem.jours_ouvert) : ru.openDaysMidi;
        const schedule = apiItem
          ? parseApiSchedule(apiItem.horaires, ru.openHour, ru.closeHour, ru.hoursLabel)
          : { openHour: ru.openHour, closeHour: ru.closeHour, hoursLabel: ru.hoursLabel };

        const [standsToday, standsTomorrow] = await Promise.all([
          fetchMenuForDate(ru.code, todayStr),
          fetchMenuForDate(ru.code, tomorrowStr),
        ]);

        return {
          ...ru,
          isOpenApi,
          openDaysMidi,
          openHour: schedule.openHour,
          closeHour: schedule.closeHour,
          hoursLabel: schedule.hoursLabel,
          standsToday,
          standsTomorrow,
        };
      })
    );

    await AsyncStorage.setItem(CACHED_MENUS_KEY, JSON.stringify(updatedList));
    return updatedList;
  } catch (e) {
    console.warn('Erreur synchro Croustillant:', e);
    return baseList;
  }
}

export function getCrowdForRestaurant(ru: CampusRestaurant): CrowdInfo {
  // 1. Fermé globalement (vacances, travaux...) selon l'API
  if (!ru.isOpenApi) {
    return { ...CROWD_CONFIG.CLOSED, waitMinutes: 'Fermé' };
  }

  const now = new Date();
  const day = now.getDay(); // 0 = Dimanche ... 6 = Samedi

  // 2. Vérifie le planning hebdomadaire officiel de l'API (ex: La K'fet fermée le vendredi midi)
  if (ru.openDaysMidi && ru.openDaysMidi[day] === false) {
    return { ...CROWD_CONFIG.CLOSED, waitMinutes: 'Fermé Aujourd’hui' };
  }

  // 3. Vérifie la plage horaire officielle du jour
  const currentHourFloat = now.getHours() + now.getMinutes() / 60;
  const isOutsideService = currentHourFloat < ru.openHour - 0.25 || currentHourFloat > ru.closeHour;
  if (isOutsideService) {
    return { ...CROWD_CONFIG.CLOSED, waitMinutes: ru.hoursLabel };
  }

  // 4. Estimation d'affluence pendant le service
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes >= 12 * 60 + 5 && minutes <= 12 * 60 + 50) return CROWD_CONFIG.FULL;
  if (minutes >= 11 * 60 + 50 && minutes <= 13 * 60 + 15) return CROWD_CONFIG.BUSY;
  if (minutes >= 11 * 60 + 30 && minutes <= 13 * 60 + 45) return CROWD_CONFIG.MODERATE;

  return CROWD_CONFIG.FLUID;
}

export async function getFavoriteRuId(): Promise<string> {
  const id = await AsyncStorage.getItem(FAVORITE_RU_KEY);
  return id || 'ru-773';
}

export async function setFavoriteRuId(id: string): Promise<void> {
  await AsyncStorage.setItem(FAVORITE_RU_KEY, id);
}