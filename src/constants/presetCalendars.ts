export interface PresetCalendar {
  id: string;
  label: string;      // Nom affiché dans la liste (ex: "Polytech DI3 - Groupe A")
  department: string; // Catégorie principale (ex: "Informatique")
  subcategory: string; // Sous-catégorie modifiable (ex: "DI3")
  icsUrl: string;     // Ton lien d'export ADE (.ics)
}

export const PRESET_CALENDARS: PresetCalendar[] = [
  {
    id: 'di3-g1',
    label: 'Polytech DI3 — Groupe A',
    department: 'Département Informatique',
    subcategory: '3A',
    icsUrl: 'https://ade.univ-tours.fr/jsp/custom/modules/plannings/5YGDXAnJ.shu',
  },
  {
    id: 'di3-g2',
    label: 'Polytech DI3 — Groupe B',
    department: 'Département Informatique',
    subcategory: '3A',
    icsUrl: 'https://ade.univ-tours.fr/jsp/custom/modules/plannings/6YPDxwYv.shu',
  },
  {
    id: 'di4-g1',
    label: 'Polytech DI4 — Groupe A',
    department: 'Département Informatique',
    subcategory: '4A',
    icsUrl: 'https://ade.univ-tours.fr/jsp/custom/modules/plannings/m32Z853k.shu',
  },
  {
    id: 'di4-g2',
    label: 'Polytech DI4 — Groupe B',
    department: 'Département Informatique',
    subcategory: '4A',
    icsUrl: 'https://ade.univ-tours.fr/jsp/custom/modules/plannings/E3pXVg3A.shu',
  },
  {
    id: 'di4-op1',
    label: 'Polytech DI4 — Option 1',
    department: 'Département Informatique',
    subcategory: '4A',
    icsUrl: 'https://ade.univ-tours.fr/jsp/custom/modules/plannings/LW15PMWa.shu',
  },
  {
    id: 'di4-op2',
    label: 'Polytech DI4 — Option 2',
    department: 'Département Informatique',
    subcategory: '4A',
    icsUrl: 'https://ade.univ-tours.fr/jsp/custom/modules/plannings/rY6q1x3z.shu',
  },
  {
    id: 'di4-op3',
    label: 'Polytech DI4 — Option 3',
    department: 'Département Informatique',
    subcategory: '4A',
    icsUrl: 'https://ade.univ-tours.fr/jsp/custom/modules/plannings/v3VEy4Wb.shu',
  },
  {
    id: 'di5',
    label: 'Polytech DI5',
    department: 'Département Informatique',
    subcategory: '5A',
    icsUrl: 'https://ade.univ-tours.fr/jsp/custom/modules/plannings/9n9JbKWP.shu',
  },
  {
    id: 'di5-alt',
    label: 'Polytech DI5- Alternants',
    department: 'Département Informatique',
    subcategory: '5A',
    icsUrl: 'https://ade.univ-tours.fr/jsp/custom/modules/plannings/E3ez0dY5.shu',
  },
  
  
  
];