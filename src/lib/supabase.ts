import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type {
  BeautyCategory,
  BeautyItem,
  BeautyLogEntry,
  BeautyLogKind,
  BeautyRoutine,
  BeautyStatus,
  RepurchaseVerdict,
  RoutineStep,
  RoutineTimeOfDay,
} from '../types/beauty';

const DEFAULT_URL = 'https://oaqzbymmhusbhvscfcrp.supabase.co';
const DEFAULT_KEY = 'sb_publishable_Y8hY9if-e5PdwcmCKALzsQ_bzUpYVHp';
const STORAGE_BUCKET = 'beauty-images';
const PRIVATE_LOG_BUCKET = 'beauty-private-logs';
const PRIVATE_PREFIX = 'private:';

const getEnvOrStorage = (key: string, storageKey: string, defaultValue: string): string => {
  const envVal = (import.meta.env as unknown as Record<string, string | undefined>)[key];
  return envVal || localStorage.getItem(storageKey) || defaultValue;
};

const getCloudConfig = () => {
  const url = getEnvOrStorage('VITE_SUPABASE_URL', 'archival_supabase_url', DEFAULT_URL);
  const anonKey = getEnvOrStorage('VITE_SUPABASE_ANON_KEY', 'archival_supabase_anon_key', DEFAULT_KEY);
  return { url, anonKey, isConfigured: Boolean(url && anonKey) };
};

let clientInstance: SupabaseClient | null = null;

const getClient = (): SupabaseClient | null => {
  const { url, anonKey, isConfigured } = getCloudConfig();
  if (!isConfigured) return null;
  if (!clientInstance) {
    clientInstance = createClient(url, anonKey);
  }
  return clientInstance;
};

// --- Auth Helpers ---

export const getAuthSession = async (): Promise<Session | null> => {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) return null;
  return data.session;
};

export const signInWithEmailPassword = async (
  email: string,
  password: string
): Promise<{ session: Session | null; error?: string }> => {
  const client = getClient();
  if (!client) {
    return { session: null, error: 'Cloud sync is not configured.' };
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    return { session: null, error: error.message };
  }
  return { session: data.session };
};

export const signOutCloud = async (): Promise<void> => {
  const client = getClient();
  if (!client) return;
  await client.auth.signOut();
};

export const onAuthStateChange = (callback: (session: Session | null) => void): (() => void) => {
  const client = getClient();
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });
  return () => {
    data.subscription.unsubscribe();
  };
};

// --- Row Mappers ---

interface BeautyItemRow {
  id: string;
  user_id: string;
  catalog_code: string | null;
  brand: string | null;
  name: string;
  shade: string | null;
  size: string | null;
  category: string | null;
  status: string | null;
  image_url: string | null;
  repurchase: string | null;
  date_opened: string | null;
  pao_months: number | null;
  favorite: boolean | null;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
}

interface BeautyRoutineRow {
  id: string;
  user_id: string;
  name: string;
  time_of_day: string | null;
  description: string | null;
  steps: RoutineStep[] | null;
  sort_order: number | null;
  created_at: string | null;
  updated_at: string | null;
}

const VALID_CATEGORIES = new Set<BeautyCategory>([
  'Makeup',
  'Skincare',
  'Hair',
  'Fragrance',
  'Body',
  'Tools',
]);
const VALID_STATUSES = new Set<BeautyStatus>(['in_use', 'wishlist', 'finished']);
const VALID_REPURCHASE = new Set<RepurchaseVerdict>(['holy_grail', 'repurchase', 'maybe', 'skip', '']);
const VALID_TIMES = new Set<RoutineTimeOfDay>(['Morning', 'Evening', 'Makeup', 'Hair', 'Weekly']);

const STORAGE_PUBLIC_RE = /^https:\/\/[^/]+\/storage\/v1\/object\/public\/([^/]+)\/([^?#]+)/i;
const STORAGE_SIGN_RE = /^https:\/\/[^/]+\/storage\/v1\/object\/sign\/([^/]+)\/([^?#]+)/i;

function sanitizeImageUrl(url: string | null | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  // Guardrail: never persist data: base64 URLs to Postgres
  if (trimmed.startsWith('data:')) return '';
  const signMatch = trimmed.match(STORAGE_SIGN_RE);
  if (signMatch) {
    const [, bucket, rawPath] = signMatch;
    if (bucket === PRIVATE_LOG_BUCKET) {
      return `${PRIVATE_PREFIX}${decodeURIComponent(rawPath)}`;
    }
    const origin = new URL(trimmed).origin;
    return `${origin}/storage/v1/object/public/${bucket}/${rawPath}`;
  }
  return trimmed;
}

async function signBeautyImageUrls(
  client: SupabaseClient,
  urls: (string | null | undefined)[]
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const toSign: { raw: string; path: string }[] = [];
  for (const raw of urls) {
    if (!raw || out.has(raw)) continue;
    const m = raw.match(STORAGE_PUBLIC_RE);
    if (m && m[1] === STORAGE_BUCKET) {
      toSign.push({ raw, path: decodeURIComponent(m[2]) });
    } else {
      out.set(raw, raw);
    }
  }
  if (toSign.length === 0) return out;
  const uniquePaths = Array.from(new Set(toSign.map((x) => x.path)));
  for (let i = 0; i < uniquePaths.length; i += 100) {
    const chunk = uniquePaths.slice(i, i + 100);
    const { data } = await client.storage.from(STORAGE_BUCKET).createSignedUrls(chunk, 3600);
    if (!Array.isArray(data)) continue;
    const byPath = new Map<string, string>();
    for (const r of data) {
      if (r.path && r.signedUrl) byPath.set(r.path, r.signedUrl);
    }
    for (const item of toSign) {
      const s = byPath.get(item.path);
      if (s) out.set(item.raw, s);
    }
  }
  return out;
}

function rowToItem(row: BeautyItemRow): BeautyItem {
  const category = VALID_CATEGORIES.has(row.category as BeautyCategory)
    ? (row.category as BeautyCategory)
    : 'Skincare';
  const status = VALID_STATUSES.has(row.status as BeautyStatus)
    ? (row.status as BeautyStatus)
    : 'in_use';
  const repurchase = VALID_REPURCHASE.has((row.repurchase || '') as RepurchaseVerdict)
    ? ((row.repurchase || '') as RepurchaseVerdict)
    : '';

  return {
    id: row.id,
    userId: row.user_id,
    catalogCode: row.catalog_code || '',
    brand: row.brand || '',
    name: row.name,
    shade: row.shade || '',
    size: row.size || '',
    category,
    status,
    imageUrl: sanitizeImageUrl(row.image_url),
    repurchase,
    dateOpened: row.date_opened || '',
    paoMonths: typeof row.pao_months === 'number' ? row.pao_months : null,
    favorite: Boolean(row.favorite),
    notes: row.notes || '',
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

function itemToRow(item: BeautyItem, userId: string): BeautyItemRow {
  return {
    id: item.id,
    user_id: userId,
    catalog_code: item.catalogCode,
    brand: item.brand,
    name: item.name,
    shade: item.shade,
    size: item.size,
    category: item.category,
    status: item.status,
    image_url: sanitizeImageUrl(item.imageUrl),
    repurchase: item.repurchase,
    date_opened: item.dateOpened || null,
    pao_months: item.paoMonths,
    favorite: item.favorite,
    notes: item.notes,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  };
}

function rowToRoutine(row: BeautyRoutineRow): BeautyRoutine {
  const timeOfDay = VALID_TIMES.has(row.time_of_day as RoutineTimeOfDay)
    ? (row.time_of_day as RoutineTimeOfDay)
    : 'Morning';

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    timeOfDay,
    description: row.description || '',
    steps: Array.isArray(row.steps) ? row.steps : [],
    sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 0,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

function routineToRow(routine: BeautyRoutine, userId: string): BeautyRoutineRow {
  return {
    id: routine.id,
    user_id: userId,
    name: routine.name,
    time_of_day: routine.timeOfDay,
    description: routine.description,
    steps: routine.steps,
    sort_order: routine.sortOrder,
    created_at: routine.createdAt,
    updated_at: routine.updatedAt,
  };
}

// --- REST CRUD (Zero Realtime Subscriptions) ---

export async function fetchCloudItems(): Promise<BeautyItem[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) return null;

  const { data, error } = await client
    .from('beauty_items')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch beauty items:', error.message);
    return null;
  }
  const items = (data as BeautyItemRow[]).map(rowToItem);
  const signedMap = await signBeautyImageUrls(client, items.map((i) => i.imageUrl));
  return items.map((i) => ({ ...i, imageUrl: signedMap.get(i.imageUrl) || i.imageUrl }));
}

export async function upsertCloudItem(item: BeautyItem): Promise<boolean> {
  const client = getClient();
  if (!client) return false;
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) return false;

  const userId = sessionData.session.user.id;
  const row = itemToRow(item, userId);

  const { error } = await client.from('beauty_items').upsert(row, { onConflict: 'id' });
  if (error) {
    console.error('Failed to upsert beauty item:', error.message);
    return false;
  }
  return true;
}

export async function deleteCloudItem(id: string): Promise<boolean> {
  const client = getClient();
  if (!client) return false;
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) return false;

  const { error } = await client.from('beauty_items').delete().eq('id', id);
  if (error) {
    console.error('Failed to delete beauty item:', error.message);
    return false;
  }
  return true;
}

export async function fetchCloudRoutines(): Promise<BeautyRoutine[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) return null;

  const { data, error } = await client
    .from('beauty_routines')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Failed to fetch beauty routines:', error.message);
    return null;
  }
  return (data as BeautyRoutineRow[]).map(rowToRoutine);
}

export async function upsertCloudRoutine(routine: BeautyRoutine): Promise<boolean> {
  const client = getClient();
  if (!client) return false;
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) return false;

  const userId = sessionData.session.user.id;
  const row = routineToRow(routine, userId);

  const { error } = await client.from('beauty_routines').upsert(row, { onConflict: 'id' });
  if (error) {
    console.error('Failed to upsert beauty routine:', error.message);
    return false;
  }
  return true;
}

export async function deleteCloudRoutine(id: string): Promise<boolean> {
  const client = getClient();
  if (!client) return false;
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) return false;

  const { error } = await client.from('beauty_routines').delete().eq('id', id);
  if (error) {
    console.error('Failed to delete beauty routine:', error.message);
    return false;
  }
  return true;
}

// --- Client-Side Image Compression & Storage Upload ---

async function compressImageToJpegBlob(file: File, maxDimension = 1200, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    let { width, height } = bitmap;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality)
    );
    if (!blob) throw new Error('Failed to encode compressed image.');
    return blob;
  } finally {
    bitmap.close();
  }
}

export async function uploadProductImage(
  file: File,
  productId: string
): Promise<{ url: string; error?: string }> {
  const client = getClient();
  if (!client) {
    return { url: '', error: 'Cloud storage is not configured.' };
  }
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) {
    return { url: '', error: 'Sign in to upload product photos.' };
  }

  try {
    const compressedBlob = await compressImageToJpegBlob(file, 1200, 0.82);
    const storagePath = `products/${productId}.jpg`;

    const { error } = await client.storage.from(STORAGE_BUCKET).upload(storagePath, compressedBlob, {
      contentType: 'image/jpeg',
      upsert: true,
      cacheControl: '31536000',
    });

    if (error) {
      return { url: '', error: error.message };
    }

    const { data: signedData, error: signErr } = await client.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(storagePath, 3600);
    if (signErr || !signedData?.signedUrl) {
      const { data: publicUrlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
      return { url: `${publicUrlData.publicUrl}?t=${Date.now()}` };
    }
    return { url: signedData.signedUrl };
  } catch (err) {
    return {
      url: '',
      error: err instanceof Error ? err.message : 'Failed to compress and upload image.',
    };
  }
}


// --- Skin & Hair Log CRUD ---

interface BeautyLogRow {
  id: string;
  user_id: string;
  kind: string;
  entry_date: string;
  title: string | null;
  notes: string | null;
  tags: string[] | null;
  sleep_hours: number | null;
  photo_url: string | null;
  pinned: boolean | null;
  created_at: string | null;
  updated_at: string | null;
}

const VALID_LOG_KINDS = new Set<BeautyLogKind>(['skin', 'hair', 'derm_note']);
const LS_BEAUTY_LOGS = 'archival_beauty_logs_v1';

export function loadLocalLogs(): BeautyLogEntry[] {
  try {
    const raw = localStorage.getItem(LS_BEAUTY_LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BeautyLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalLogs(logs: BeautyLogEntry[]): void {
  try {
    localStorage.setItem(LS_BEAUTY_LOGS, JSON.stringify(logs));
  } catch {
    // ignore
  }
}

function rowToLog(row: BeautyLogRow): BeautyLogEntry {
  const kind: BeautyLogKind = VALID_LOG_KINDS.has(row.kind as BeautyLogKind)
    ? (row.kind as BeautyLogKind)
    : 'skin';
  const rawPhoto = sanitizeImageUrl(row.photo_url);
  const isPrivate = rawPhoto.startsWith(PRIVATE_PREFIX);
  return {
    id: row.id,
    userId: row.user_id,
    kind,
    entryDate: row.entry_date || new Date().toISOString().slice(0, 10),
    title: row.title || '',
    notes: row.notes || '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    sleepHours: typeof row.sleep_hours === 'number' ? row.sleep_hours : null,
    photoUrl: isPrivate ? '' : rawPhoto,
    photoPath: isPrivate ? rawPhoto : '',
    pinned: Boolean(row.pinned),
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

export async function fetchCloudLogs(): Promise<BeautyLogEntry[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) return null;

  const { data, error } = await client
    .from('beauty_logs')
    .select('*')
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch beauty logs:', error.message);
    return null;
  }

  const entries = (data as BeautyLogRow[]).map(rowToLog);
  const privatePaths = entries
    .map((e) => (e.photoPath?.startsWith(PRIVATE_PREFIX) ? e.photoPath.slice(PRIVATE_PREFIX.length) : ''))
    .filter(Boolean);

  if (privatePaths.length > 0) {
    const { data: signedList } = await client.storage
      .from(PRIVATE_LOG_BUCKET)
      .createSignedUrls(privatePaths, 3600);
    if (Array.isArray(signedList)) {
      const signedByPath = new Map<string, string>();
      for (const item of signedList) {
        if (item.path && item.signedUrl) {
          signedByPath.set(item.path, item.signedUrl);
        }
      }
      for (const entry of entries) {
        if (entry.photoPath?.startsWith(PRIVATE_PREFIX)) {
          const rel = entry.photoPath.slice(PRIVATE_PREFIX.length);
          const signed = signedByPath.get(rel);
          if (signed) entry.photoUrl = signed;
        }
      }
    }
  }

  return entries;
}

export async function upsertCloudLog(entry: BeautyLogEntry): Promise<boolean> {
  const client = getClient();
  if (!client) return false;
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) return false;

  const persistedPhoto = entry.photoPath?.startsWith(PRIVATE_PREFIX)
    ? entry.photoPath
    : entry.photoUrl.startsWith(PRIVATE_PREFIX)
    ? entry.photoUrl
    : '';

  const { error } = await client.from('beauty_logs').upsert(
    {
      id: entry.id,
      user_id: sessionData.session.user.id,
      kind: entry.kind,
      entry_date: entry.entryDate,
      title: entry.title.trim(),
      notes: entry.notes,
      tags: entry.tags,
      sleep_hours: entry.sleepHours,
      photo_url: sanitizeImageUrl(persistedPhoto),
      pinned: entry.pinned,
      created_at: entry.createdAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    console.error('Failed to upsert beauty log:', error.message);
    return false;
  }
  return true;
}

export async function deleteCloudLog(id: string): Promise<boolean> {
  const client = getClient();
  if (!client) return false;
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) return false;

  const { error } = await client.from('beauty_logs').delete().eq('id', id);
  if (error) {
    console.error('Failed to delete beauty log:', error.message);
    return false;
  }
  return true;
}

export async function uploadLogPhoto(
  file: File,
  logId: string
): Promise<{ url: string; photoPath: string; error?: string }> {
  const client = getClient();
  if (!client) {
    return { url: '', photoPath: '', error: 'Cloud storage is not configured.' };
  }
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) {
    return { url: '', photoPath: '', error: 'Sign in to upload check-in photos.' };
  }

  try {
    const compressedBlob = await compressImageToJpegBlob(file, 1400, 0.82);
    const storagePath = `logs/${logId}.jpg`;

    const { error } = await client.storage.from(PRIVATE_LOG_BUCKET).upload(storagePath, compressedBlob, {
      contentType: 'image/jpeg',
      upsert: true,
      cacheControl: '3600',
    });

    if (error) {
      return { url: '', photoPath: '', error: error.message };
    }

    const { data: signedData, error: signErr } = await client.storage
      .from(PRIVATE_LOG_BUCKET)
      .createSignedUrl(storagePath, 3600);

    if (signErr || !signedData?.signedUrl) {
      return { url: '', photoPath: `${PRIVATE_PREFIX}${storagePath}`, error: signErr?.message };
    }

    return {
      url: signedData.signedUrl,
      photoPath: `${PRIVATE_PREFIX}${storagePath}`,
    };
  } catch (err) {
    return {
      url: '',
      photoPath: '',
      error: err instanceof Error ? err.message : 'Failed to compress and upload photo.',
    };
  }
}
