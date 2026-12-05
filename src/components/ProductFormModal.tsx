import React, { useRef, useState } from 'react';
import { ImagePlus, Link as LinkIcon, Loader2, Star, Trash2, X } from 'lucide-react';
import {
  BEAUTY_CATEGORIES,
  BEAUTY_STATUS_LABELS,
  REPURCHASE_LABELS,
  type BeautyCategory,
  type BeautyItem,
  type BeautyStatus,
  type RepurchaseVerdict,
} from '../types/beauty';
import { uploadProductImage } from '../lib/supabase';

interface ProductFormModalProps {
  initialItem?: BeautyItem | null;
  nextCatalogCode: string;
  isAuthenticated: boolean;
  onClose: () => void;
  onSave: (item: BeautyItem) => Promise<void> | void;
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bty-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  initialItem,
  nextCatalogCode,
  isAuthenticated,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(initialItem);
  const [itemId] = useState(() => initialItem?.id || generateUuid());
  const [catalogCode, setCatalogCode] = useState(initialItem?.catalogCode || nextCatalogCode);
  const [brand, setBrand] = useState(initialItem?.brand || '');
  const [name, setName] = useState(initialItem?.name || '');
  const [shade, setShade] = useState(initialItem?.shade || '');
  const [size, setSize] = useState(initialItem?.size || '');
  const [category, setCategory] = useState<BeautyCategory>(initialItem?.category || 'Skincare');
  const [status, setStatus] = useState<BeautyStatus>(initialItem?.status || 'in_use');
  const [repurchase, setRepurchase] = useState<RepurchaseVerdict>(initialItem?.repurchase || '');
  const [dateOpened, setDateOpened] = useState(initialItem?.dateOpened || '');
  const [paoMonths, setPaoMonths] = useState<string>(
    initialItem?.paoMonths != null ? String(initialItem.paoMonths) : ''
  );
  const [favorite, setFavorite] = useState(Boolean(initialItem?.favorite));
  const [imageUrl, setImageUrl] = useState(initialItem?.imageUrl || '');
  const [notes, setNotes] = useState(initialItem?.notes || '');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!isAuthenticated) {
      setError('Sign in to upload product photos, or paste an image URL below.');
      return;
    }

    setUploading(true);
    setError('');
    const result = await uploadProductImage(file, itemId);
    setUploading(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    setImageUrl(result.url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Product name is required.');
      return;
    }

    const trimmedUrl = imageUrl.trim();
    if (trimmedUrl.startsWith('data:')) {
      setError('Please upload the photo or paste a direct https:// image URL.');
      return;
    }

    const parsedPao = paoMonths.trim() ? parseInt(paoMonths.trim(), 10) : null;
    if (parsedPao !== null && (Number.isNaN(parsedPao) || parsedPao < 0)) {
      setError('PAO months must be a valid positive number.');
      return;
    }

    setSaving(true);
    setError('');
    const now = new Date().toISOString();

    const itemToSave: BeautyItem = {
      id: itemId,
      userId: initialItem?.userId,
      catalogCode: catalogCode.trim() || nextCatalogCode,
      brand: brand.trim(),
      name: name.trim(),
      shade: shade.trim(),
      size: size.trim(),
      category,
      status,
      imageUrl: trimmedUrl,
      repurchase,
      dateOpened: dateOpened.trim(),
      paoMonths: parsedPao,
      favorite,
      notes: notes.trim(),
      createdAt: initialItem?.createdAt || now,
      updatedAt: now,
    };

    try {
      await onSave(itemToSave);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bty-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="bty-modal bty-modal-form" onClick={(e) => e.stopPropagation()}>
        <div className="bty-modal-header">
          <div className="bty-modal-header-meta">
            <span className="bty-mono-overline">
              {isEditing ? 'EDIT PRODUCT' : 'NEW PRODUCT'}
            </span>
            <span className="bty-meta-sep">/</span>
            <span className="bty-mono-overline">{catalogCode}</span>
          </div>
          <button
            type="button"
            className="bty-icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="bty-modal-form-shell">
          <div className="bty-modal-scroll">
            <div className="bty-form">
              {error && <div className="bty-form-error">{error}</div>}

              {/* Photo Upload + URL */}
              <div className="bty-photo-section">
                <div className="bty-photo-preview">
                  {imageUrl ? (
                    <>
                      <img src={imageUrl} alt="Product preview" />
                      <button
                        type="button"
                        className="bty-photo-clear"
                        onClick={() => setImageUrl('')}
                        aria-label="Remove photo"
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  ) : (
                    <div className="bty-photo-empty">
                      <ImagePlus size={20} strokeWidth={1.5} />
                      <span>NO PHOTO</span>
                    </div>
                  )}
                </div>

                <div className="bty-photo-controls">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                  <button
                    type="button"
                    className="bty-btn-outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? (
                      <>
                        <Loader2 size={13} className="bty-spin" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus size={13} />
                        <span>Upload Photo</span>
                      </>
                    )}
                  </button>

                  <label className="bty-field bty-url-field">
                    <span>
                      <LinkIcon size={10} /> Or External Image URL
                    </span>
                    <input
                      type="url"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://..."
                    />
                  </label>
                </div>
              </div>

              <div className="bty-field-grid">
                <label className="bty-field">
                  <span>Brand</span>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. Westman Atelier"
                  />
                </label>

                <label className="bty-field">
                  <span>Product Name *</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Baby Cheeks Blush Stick"
                    required
                  />
                </label>
              </div>

              <div className="bty-field-grid">
                <label className="bty-field">
                  <span>Shade / Variant</span>
                  <input
                    type="text"
                    value={shade}
                    onChange={(e) => setShade(e.target.value)}
                    placeholder="e.g. Dou Dou"
                  />
                </label>

                <label className="bty-field">
                  <span>Size</span>
                  <input
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="e.g. 50 ml, 6 g"
                  />
                </label>
              </div>

              <div className="bty-field-grid">
                <label className="bty-field">
                  <span>Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as BeautyCategory)}
                  >
                    {BEAUTY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="bty-field">
                  <span>Status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as BeautyStatus)}
                  >
                    {(Object.keys(BEAUTY_STATUS_LABELS) as BeautyStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {BEAUTY_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="bty-field-grid bty-field-grid-3">
                <label className="bty-field">
                  <span>Repurchase Verdict</span>
                  <select
                    value={repurchase}
                    onChange={(e) => setRepurchase(e.target.value as RepurchaseVerdict)}
                  >
                    <option value="">Undecided</option>
                    {(Object.keys(REPURCHASE_LABELS) as Exclude<RepurchaseVerdict, ''>[]).map(
                      (verdict) => (
                        <option key={verdict} value={verdict}>
                          {REPURCHASE_LABELS[verdict]}
                        </option>
                      )
                    )}
                  </select>
                </label>

                <label className="bty-field">
                  <span>Date Opened</span>
                  <input
                    type="date"
                    value={dateOpened}
                    onChange={(e) => setDateOpened(e.target.value)}
                  />
                </label>

                <label className="bty-field">
                  <span>PAO (Months)</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={paoMonths}
                    onChange={(e) => setPaoMonths(e.target.value)}
                    placeholder="12"
                  />
                </label>
              </div>

              <div className="bty-field-grid">
                <label className="bty-field">
                  <span>Catalog Code</span>
                  <input
                    type="text"
                    value={catalogCode}
                    onChange={(e) => setCatalogCode(e.target.value)}
                    placeholder="ARC-BTY-001"
                  />
                </label>

                <div className="bty-field">
                  <span>Favorite</span>
                  <button
                    type="button"
                    className={`bty-toggle-btn ${favorite ? 'is-active' : ''}`}
                    onClick={() => setFavorite((prev) => !prev)}
                  >
                    <Star size={14} fill={favorite ? 'currentColor' : 'none'} />
                    <span>{favorite ? 'Starred Favorite' : 'Mark as Favorite'}</span>
                  </button>
                </div>
              </div>

              <label className="bty-field">
                <span>Notes</span>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Application notes, finish, scent, skin response..."
                />
              </label>
            </div>
          </div>

          <div className="bty-modal-footer">
            <button type="button" className="bty-btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="bty-btn-primary"
              disabled={saving || uploading}
            >
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Add to Inventory'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
