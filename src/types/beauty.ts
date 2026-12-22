export type BeautyCategory =
  | 'Makeup'
  | 'Skincare'
  | 'Hair'
  | 'Fragrance'
  | 'Body'
  | 'Tools';

export const BEAUTY_CATEGORIES: BeautyCategory[] = [
  'Makeup',
  'Skincare',
  'Hair',
  'Fragrance',
  'Body',
  'Tools',
];

export type BeautyStatus = 'in_use' | 'wishlist' | 'finished';

export const BEAUTY_STATUS_LABELS: Record<BeautyStatus, string> = {
  in_use: 'In Use',
  wishlist: 'Wishlist',
  finished: 'Finished',
};

export type RepurchaseVerdict = 'holy_grail' | 'repurchase' | 'maybe' | 'skip' | '';

export const REPURCHASE_LABELS: Record<Exclude<RepurchaseVerdict, ''>, string> = {
  holy_grail: 'Holy Grail',
  repurchase: 'Repurchase',
  maybe: 'Maybe',
  skip: 'Skip',
};

export interface BeautyItem {
  id: string;
  userId?: string;
  catalogCode: string;
  brand: string;
  name: string;
  shade: string;
  size: string;
  category: BeautyCategory;
  status: BeautyStatus;
  imageUrl: string;
  repurchase: RepurchaseVerdict;
  dateOpened: string; // YYYY-MM-DD or ''
  paoMonths: number | null;
  favorite: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type RoutineTimeOfDay = 'Morning' | 'Evening' | 'Makeup' | 'Hair' | 'Weekly';

export const ROUTINE_TIMES: RoutineTimeOfDay[] = [
  'Morning',
  'Evening',
  'Makeup',
  'Hair',
  'Weekly',
];

export interface RoutineStep {
  id: string;
  label: string;
  productIds: string[];
  frequency?: string;
  notes?: string;
}

export interface BeautyRoutine {
  id: string;
  userId?: string;
  name: string;
  timeOfDay: RoutineTimeOfDay;
  description: string;
  steps: RoutineStep[];
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type BeautyTab = 'inventory' | 'routines' | 'log';

export type BeautyLogKind = 'skin' | 'hair' | 'derm_note';

export const SKIN_LOG_TAGS = [
  'Clear',
  'Hormonal Jawline',
  'Left-Chin Flare',
  'Routine Change',
  'Good Sleep',
  'Low Sleep / Stress',
  'Derm Visit',
] as const;

export const HAIR_LOG_TAGS = [
  'Haircut / Trim',
  'Natural Curls',
  'Wash Day',
  'Clarifying Reset',
  'Length Check',
  'Gentle Styling',
] as const;

export interface BeautyLogEntry {
  id: string;
  userId?: string;
  kind: BeautyLogKind;
  entryDate: string; // YYYY-MM-DD
  title: string;
  notes: string;
  tags: string[];
  sleepHours: number | null;
  photoUrl: string;
  /** Canonical private storage reference (e.g. 'private:logs/<id>.jpg') persisted to DB */
  photoPath?: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_DERM_PREP_NOTE = `Questions for Dermatologist:
• Main skin concerns & timeline
• Current AM / PM routine
• Topical preferences & questions`;
