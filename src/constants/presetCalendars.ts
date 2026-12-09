import adeCalendarData from './polytech_ade.json';

export interface PresetCalendar {
  id: string;
  label: string;      // Nom affiché dans la liste (ex: "Polytech DI3 - Groupe A")
  department: string; // Catégorie principale (ex: "Informatique")
  subcategory: string; // Sous-catégorie modifiable (ex: "DI3")
  icsUrl: string;     // Ton lien d'export ADE (.ics)
}

const CURATED_PRESET_CALENDARS: PresetCalendar[] = [
];

const curatedCalendarUrls = new Set(CURATED_PRESET_CALENDARS.map((preset) => preset.icsUrl));

const importedPresetCalendars: PresetCalendar[] = adeCalendarData
  .filter((calendar) => !curatedCalendarUrls.has(calendar.icsUrl))
  .map((calendar) => ({
    id: `ade-${calendar.id}`,
    label: calendar.name.replace(/_/g, ' '),
    department: (calendar.path[0] || calendar.department).replace(/_/g, ' '),
    subcategory: (calendar.path[1] || calendar.name).replace(/_/g, ' '),
    icsUrl: calendar.icsUrl,
  }));

export const PRESET_CALENDARS: PresetCalendar[] = [
  ...CURATED_PRESET_CALENDARS,
  ...importedPresetCalendars,
];