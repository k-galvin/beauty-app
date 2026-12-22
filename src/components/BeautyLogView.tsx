import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  Check,
  Moon,
  Pencil,
  Plus,
  Sparkles,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_DERM_PREP_NOTE,
  HAIR_LOG_TAGS,
  SKIN_LOG_TAGS,
  type BeautyLogEntry,
  type BeautyLogKind,
} from '../types/beauty';
import { uploadLogPhoto } from '../lib/supabase';

interface BeautyLogViewProps {
  logs: BeautyLogEntry[];
  isAuthenticated: boolean;
  onSaveLog: (entry: BeautyLogEntry) => void;
  onDeleteLog: (id: string) => void;
}

const DERM_PREP_ID = 'beauty-derm-prep-card';

function formatDisplayDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const BeautyLogView: React.FC<BeautyLogViewProps> = ({
  logs,
  isAuthenticated,
  onSaveLog,
  onDeleteLog,
}) => {
  const [filterKind, setFilterKind] = useState<'all' | 'skin' | 'hair'>('all');
  const [editingDerm, setEditingDerm] = useState(false);

  // New / Edit entry form
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kind, setKind] = useState<'skin' | 'hair'>('skin');
  const [entryDate, setEntryDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [sleepHours, setSleepHours] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [photoPath, setPhotoPath] = useState<string>('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dermEntry = useMemo(
    () => logs.find((l) => l.kind === 'derm_note' || l.id === DERM_PREP_ID) || null,
    [logs]
  );

  const [dermDraft, setDermDraft] = useState<string>(
    dermEntry?.notes || DEFAULT_DERM_PREP_NOTE
  );

  const timelineEntries = useMemo(() => {
    return logs
      .filter((l) => l.kind !== 'derm_note' && l.id !== DERM_PREP_ID)
      .filter((l) => (filterKind === 'all' ? true : l.kind === filterKind))
      .sort((a, b) => b.entryDate.localeCompare(a.entryDate) || b.createdAt.localeCompare(a.createdAt));
  }, [logs, filterKind]);

  const skinCount = useMemo(
    () => logs.filter((l) => l.kind === 'skin').length,
    [logs]
  );
  const hairCount = useMemo(
    () => logs.filter((l) => l.kind === 'hair').length,
    [logs]
  );

  function openNewComposer(defaultKind: 'skin' | 'hair' = 'skin') {
    setEditingId(null);
    setKind(defaultKind);
    setEntryDate(new Date().toISOString().slice(0, 10));
    setTitle('');
    setNotes('');
    setTags([]);
    setSleepHours('');
    setPhotoUrl('');
    setPhotoPath('');
    setPhotoError(null);
    setComposerOpen(true);
  }

  function openEditComposer(entry: BeautyLogEntry) {
    setEditingId(entry.id);
    setKind(entry.kind === 'hair' ? 'hair' : 'skin');
    setEntryDate(entry.entryDate);
    setTitle(entry.title);
    setNotes(entry.notes);
    setTags(entry.tags);
    setSleepHours(entry.sleepHours != null ? String(entry.sleepHours) : '');
    setPhotoUrl(entry.photoUrl);
    setPhotoPath(entry.photoPath || '');
    setPhotoError(null);
    setComposerOpen(true);
  }

  function toggleTag(t: string) {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    setUploadingPhoto(true);
    const idForUpload = editingId || `log-${Date.now()}`;
    const res = await uploadLogPhoto(file, idForUpload);
    setUploadingPhoto(false);
    if (res.error || !res.url) {
      setPhotoError(res.error || 'Could not upload photo.');
      return;
    }
    setPhotoUrl(res.url);
    setPhotoPath(res.photoPath);
    if (!editingId) setEditingId(idForUpload);
  }

  function handleSubmitEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() && !notes.trim()) return;
    const now = new Date().toISOString();
    const existing = editingId ? logs.find((l) => l.id === editingId) : null;
    const parsedSleep = sleepHours.trim() ? Number(sleepHours) : null;

    const entry: BeautyLogEntry = {
      id: editingId || `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: kind as BeautyLogKind,
      entryDate: entryDate || now.slice(0, 10),
      title: title.trim() || (kind === 'skin' ? 'Skin Check-In' : 'Hair Check-In'),
      notes: notes.trim(),
      tags,
      sleepHours: parsedSleep !== null && !Number.isNaN(parsedSleep) ? parsedSleep : null,
      photoUrl,
      photoPath,
      pinned: false,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    onSaveLog(entry);
    setComposerOpen(false);
  }

  function handleSaveDermPrep() {
    const now = new Date().toISOString();
    const entry: BeautyLogEntry = {
      id: dermEntry?.id || DERM_PREP_ID,
      kind: 'derm_note',
      entryDate: now.slice(0, 10),
      title: 'Dermatologist Prep & Questions',
      notes: dermDraft.trim(),
      tags: ['Derm Visit'],
      sleepHours: null,
      photoUrl: '',
      pinned: true,
      createdAt: dermEntry?.createdAt || now,
      updatedAt: now,
    };
    onSaveLog(entry);
    setEditingDerm(false);
  }

  const availableTags = kind === 'skin' ? SKIN_LOG_TAGS : HAIR_LOG_TAGS;

  if (!isAuthenticated) {
    return (
      <section className="bty-log-view" aria-label="Skin and Hair Log">
        <div className="bty-empty-state">
          <div className="bty-empty-code">VOL. 02 // PRIVATE LOG</div>
          <h2 className="bty-empty-title">Sign In Required</h2>
          <p className="bty-empty-desc">
            Your Skin &amp; Hair Log, derm notes, and progress photos are strictly private and
            only accessible when signed in.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="bty-log-view" aria-label="Skin and Hair Log">
      {/* Pinned Dermatologist Prep Card */}
      <div className="bty-derm-card">
        <div className="bty-derm-card__header">
          <div className="bty-derm-card__title-wrap">
            <span className="bty-mono-overline bty-derm-card__kicker">
              <Stethoscope size={11} />
              <span>DERM PREP CARD</span>
            </span>
            <h2 className="bty-derm-card__title">Notes &amp; Questions for the Dermatologist</h2>
          </div>
          {!editingDerm ? (
            <button
              type="button"
              className="bty-btn-outline"
              onClick={() => {
                setDermDraft(dermEntry?.notes || DEFAULT_DERM_PREP_NOTE);
                setEditingDerm(true);
              }}
            >
              <Pencil size={12} />
              <span>Edit Notes</span>
            </button>
          ) : (
            <div className="bty-derm-card__actions">
              <button
                type="button"
                className="bty-btn-primary"
                onClick={handleSaveDermPrep}
              >
                <Check size={12} />
                <span>Save</span>
              </button>
              <button
                type="button"
                className="bty-btn-outline"
                onClick={() => setEditingDerm(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {editingDerm ? (
          <textarea
            className="bty-derm-card__textarea"
            rows={6}
            value={dermDraft}
            onChange={(e) => setDermDraft(e.target.value)}
            placeholder="Questions to ask, current actives, flare patterns..."
          />
        ) : (
          <div className="bty-derm-card__body">
            {(dermEntry?.notes || DEFAULT_DERM_PREP_NOTE).split('\n').map((line, i) => (
              <p key={i} className={line.trim() ? 'bty-derm-line' : 'bty-derm-spacer'}>
                {line}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Filter Toolbar + New Check-In Actions */}
      <div className="bty-toolbar bty-log-toolbar">
        <div className="bty-category-pills" role="tablist" aria-label="Log category">
          <button
            type="button"
            role="tab"
            aria-selected={filterKind === 'all'}
            className={`bty-pill ${filterKind === 'all' ? 'is-active' : ''}`}
            onClick={() => setFilterKind('all')}
          >
            All ({skinCount + hairCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterKind === 'skin'}
            className={`bty-pill ${filterKind === 'skin' ? 'is-active' : ''}`}
            onClick={() => setFilterKind('skin')}
          >
            Skin ({skinCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterKind === 'hair'}
            className={`bty-pill ${filterKind === 'hair' ? 'is-active' : ''}`}
            onClick={() => setFilterKind('hair')}
          >
            Hair ({hairCount})
          </button>
        </div>

        <div className="bty-log-quick-btns">
          <button
            type="button"
            className="bty-btn-outline"
            onClick={() => openNewComposer('skin')}
          >
            <Plus size={13} />
            <span>Skin Check-In</span>
          </button>
          <button
            type="button"
            className="bty-btn-outline"
            onClick={() => openNewComposer('hair')}
          >
            <Plus size={13} />
            <span>Hair Entry</span>
          </button>
        </div>
      </div>

      {/* Inline Composer */}
      {composerOpen && (
        <form className="bty-log-composer" onSubmit={handleSubmitEntry}>
          <div className="bty-log-composer__head">
            <div className="bty-category-pills">
              <button
                type="button"
                className={`bty-pill ${kind === 'skin' ? 'is-active' : ''}`}
                onClick={() => {
                  setKind('skin');
                  setTags([]);
                }}
              >
                Skin Check-In
              </button>
              <button
                type="button"
                className={`bty-pill ${kind === 'hair' ? 'is-active' : ''}`}
                onClick={() => {
                  setKind('hair');
                  setTags([]);
                }}
              >
                Hair Grow-Out / Wash Day
              </button>
            </div>
            <button
              type="button"
              className="bty-icon-close"
              onClick={() => setComposerOpen(false)}
              aria-label="Close check-in form"
            >
              <X size={15} />
            </button>
          </div>

          <div className="bty-log-composer__row">
            <label className="bty-log-field bty-log-field--grow">
              <span className="bty-mono-overline">TITLE</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  kind === 'skin'
                    ? 'e.g. Jawline calm after 8h sleep week'
                    : 'e.g. Trim + natural curl air-dry test'
                }
              />
            </label>

            <label className="bty-log-field">
              <span className="bty-mono-overline">DATE</span>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </label>

            {kind === 'skin' && (
              <label className="bty-log-field bty-log-field--sleep">
                <span className="bty-mono-overline">SLEEP (HRS)</span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="14"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(e.target.value)}
                  placeholder="8.0"
                />
              </label>
            )}
          </div>

          <div className="bty-log-field">
            <span className="bty-mono-overline">TAGS</span>
            <div className="bty-log-tags-picker">
              {availableTags.map((t) => {
                const active = tags.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    className={`bty-log-tag-pill ${active ? 'is-active' : ''}`}
                    onClick={() => toggleTag(t)}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="bty-log-field">
            <span className="bty-mono-overline">OBSERVATIONS</span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                kind === 'skin'
                  ? 'Barrier feel, routine tweaks, diet/sleep notes, flare status...'
                  : 'Haircut/length update, products used, curl definition, hard-water reset...'
              }
            />
          </label>

          <div className="bty-log-composer__footer">
            <div className="bty-log-photo-controls">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handlePhotoSelected}
              />
              <button
                type="button"
                className="bty-btn-outline"
                disabled={uploadingPhoto || !isAuthenticated}
                onClick={() => fileInputRef.current?.click()}
                title={isAuthenticated ? 'Attach a progress photo' : 'Sign in to upload photos'}
              >
                <Camera size={13} />
                <span>
                  {uploadingPhoto
                    ? 'Uploading...'
                    : photoUrl
                    ? 'Replace Photo'
                    : 'Add Progress Photo'}
                </span>
              </button>
              {photoUrl && (
                <div className="bty-log-photo-preview">
                  <img src={photoUrl} alt="Check-in preview" />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoUrl('');
                      setPhotoPath('');
                    }}
                    aria-label="Remove photo"
                  >
                    <X size={11} />
                  </button>
                </div>
              )}
              {photoError && <span className="bty-log-error">{photoError}</span>}
            </div>

            <button type="submit" className="bty-btn-primary">
              <Check size={13} />
              <span>{editingId ? 'Save Changes' : 'Save Entry'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Timeline */}
      {timelineEntries.length === 0 ? (
        <div className="bty-empty-state">
          <div className="bty-empty-code">VOL. 02 // SKIN &amp; HAIR LOG</div>
          <h2 className="bty-empty-title">Start Your 2027 Check-In Log</h2>
          <p className="bty-empty-desc">
            Track skin barrier &amp; sleep patterns ahead of derm visits, and log haircuts,
            natural curl days, and length check-ins as your hair grows out.
          </p>
          <button
            type="button"
            className="bty-btn-primary"
            onClick={() => openNewComposer(filterKind === 'hair' ? 'hair' : 'skin')}
          >
            <Sparkles size={13} />
            <span>Log First Check-In</span>
          </button>
        </div>
      ) : (
        <div className="bty-log-timeline">
          {timelineEntries.map((entry) => (
            <article key={entry.id} className="bty-log-card">
              <div className="bty-log-card__top">
                <div className="bty-log-card__meta">
                  <span className={`bty-log-kind-badge is-${entry.kind}`}>
                    {entry.kind === 'skin' ? 'SKIN' : 'HAIR'}
                  </span>
                  <span className="bty-log-date">
                    <Calendar size={11} />
                    {formatDisplayDate(entry.entryDate)}
                  </span>
                  {entry.sleepHours != null && (
                    <span className="bty-log-sleep">
                      <Moon size={11} />
                      {entry.sleepHours}h sleep
                    </span>
                  )}
                </div>

                <div className="bty-log-card__actions">
                  <button
                    type="button"
                    className="bty-log-action-btn"
                    onClick={() => openEditComposer(entry)}
                    aria-label="Edit entry"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    className="bty-log-action-btn is-danger"
                    onClick={() => onDeleteLog(entry.id)}
                    aria-label="Delete entry"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              <h3 className="bty-log-card__title">{entry.title}</h3>

              {entry.tags.length > 0 && (
                <div className="bty-log-card__tags">
                  {entry.tags.map((t) => (
                    <span key={t} className="bty-log-card__tag">
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {entry.notes && <p className="bty-log-card__notes">{entry.notes}</p>}

              {entry.photoUrl && (
                <div className="bty-log-card__photo">
                  <img src={entry.photoUrl} alt={entry.title} loading="lazy" />
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
