import React, { useMemo } from 'react';
import { Calendar, Clock, Edit3, Layers, Sparkles, Star, Trash2, X } from 'lucide-react';
import {
  BEAUTY_STATUS_LABELS,
  REPURCHASE_LABELS,
  type BeautyItem,
  type BeautyRoutine,
} from '../types/beauty';

interface ProductDetailModalProps {
  item: BeautyItem;
  routines: BeautyRoutine[];
  onClose: () => void;
  onEdit: (item: BeautyItem) => void;
  onDelete: (id: string) => void;
  onToggleFavorite: (item: BeautyItem, e: React.MouseEvent) => void;
  onSelectRoutine?: (routine: BeautyRoutine) => void;
}

function formatDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function computePaoExpiry(dateOpened: string, paoMonths: number | null): { label: string; expired: boolean } | null {
  if (!dateOpened || !paoMonths || paoMonths <= 0) return null;
  const parts = dateOpened.split('-');
  if (parts.length !== 3) return null;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return null;
  d.setMonth(d.getMonth() + paoMonths);
  const expired = d.getTime() < Date.now();
  return {
    label: d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
    expired,
  };
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  item,
  routines,
  onClose,
  onEdit,
  onDelete,
  onToggleFavorite,
  onSelectRoutine,
}) => {
  const linkedRoutines = useMemo(
    () =>
      routines.filter((routine) =>
        routine.steps.some((step) => step.productIds.includes(item.id))
      ),
    [routines, item.id]
  );

  const paoInfo = useMemo(
    () => computePaoExpiry(item.dateOpened, item.paoMonths),
    [item.dateOpened, item.paoMonths]
  );

  const handleDelete = () => {
    if (window.confirm(`Remove "${item.brand ? `${item.brand} ` : ''}${item.name}" from your archive?`)) {
      onDelete(item.id);
    }
  };

  return (
    <div className="bty-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="bty-modal bty-modal-detail" onClick={(e) => e.stopPropagation()}>
        <div className="bty-modal-header">
          <div className="bty-modal-header-meta">
            <span className="bty-mono-overline">{item.catalogCode || 'ARC-BTY'}</span>
            <span className="bty-meta-sep">/</span>
            <span className="bty-mono-overline">{item.category}</span>
          </div>
          <div className="bty-modal-header-actions">
            <button
              type="button"
              className={`bty-icon-btn ${item.favorite ? 'is-fav' : ''}`}
              onClick={(e) => onToggleFavorite(item, e)}
              aria-label={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Star size={15} fill={item.favorite ? 'currentColor' : 'none'} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="bty-icon-btn"
              onClick={() => onEdit(item)}
              aria-label="Edit product"
            >
              <Edit3 size={15} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="bty-icon-btn is-danger"
              onClick={handleDelete}
              aria-label="Delete product"
            >
              <Trash2 size={15} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="bty-icon-btn"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="bty-modal-scroll">
          <div className="bty-detail-layout">
            <div className="bty-detail-media">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={`${item.brand} ${item.name}`}
                  className="bty-detail-img"
                />
              ) : (
                <div className="bty-card-placeholder is-large">
                  <span className="bty-placeholder-cat">{item.category}</span>
                  <span className="bty-placeholder-monogram">
                    {(item.brand || item.name || 'B').slice(0, 1).toUpperCase()}
                  </span>
                </div>
              )}
            </div>

            <div className="bty-detail-content">
              <div className="bty-detail-badges">
                <span className={`bty-status-pill is-${item.status}`}>
                  {BEAUTY_STATUS_LABELS[item.status]}
                </span>
                {item.repurchase && (
                  <span className={`bty-verdict-badge is-${item.repurchase}`}>
                    {item.repurchase === 'holy_grail' && <Sparkles size={10} strokeWidth={2} />}
                    {REPURCHASE_LABELS[item.repurchase]}
                  </span>
                )}
              </div>

              <div className="bty-detail-brand">{item.brand || 'Unbranded'}</div>
              <h2 className="bty-detail-name">{item.name}</h2>

              <dl className="bty-detail-specs">
                {item.shade && (
                  <div className="bty-spec-row">
                    <dt>Shade / Variant</dt>
                    <dd>{item.shade}</dd>
                  </div>
                )}
                {item.size && (
                  <div className="bty-spec-row">
                    <dt>Size</dt>
                    <dd>{item.size}</dd>
                  </div>
                )}
                {item.dateOpened && (
                  <div className="bty-spec-row">
                    <dt>
                      <Calendar size={11} /> Opened
                    </dt>
                    <dd>{formatDate(item.dateOpened)}</dd>
                  </div>
                )}
                {item.paoMonths != null && item.paoMonths > 0 && (
                  <div className="bty-spec-row">
                    <dt>
                      <Clock size={11} /> PAO Shelf Life
                    </dt>
                    <dd>
                      {item.paoMonths}M
                      {paoInfo && (
                        <span className={`bty-pao-tag ${paoInfo.expired ? 'is-expired' : ''}`}>
                          {paoInfo.expired ? `Past ${paoInfo.label}` : `Use by ${paoInfo.label}`}
                        </span>
                      )}
                    </dd>
                  </div>
                )}
              </dl>

              {item.notes && (
                <div className="bty-detail-section">
                  <div className="bty-section-overline">ARCHIVE NOTES</div>
                  <p className="bty-detail-notes">{item.notes}</p>
                </div>
              )}

              <div className="bty-detail-section">
                <div className="bty-section-overline">
                  <Layers size={11} /> USED IN ROUTINES ({linkedRoutines.length})
                </div>
                {linkedRoutines.length === 0 ? (
                  <p className="bty-muted-copy">Not linked to any routine yet.</p>
                ) : (
                  <div className="bty-linked-routines">
                    {linkedRoutines.map((routine) => {
                      const matchedSteps = routine.steps
                        .filter((s) => s.productIds.includes(item.id))
                        .map((s) => s.label)
                        .filter(Boolean);
                      return (
                        <button
                          key={routine.id}
                          type="button"
                          className="bty-linked-routine-row"
                          onClick={() => onSelectRoutine?.(routine)}
                        >
                          <div>
                            <div className="bty-linked-routine-time">{routine.timeOfDay}</div>
                            <div className="bty-linked-routine-name">{routine.name}</div>
                          </div>
                          {matchedSteps.length > 0 && (
                            <span className="bty-linked-routine-step">
                              {matchedSteps.join(', ')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
