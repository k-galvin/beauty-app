import React from 'react';
import { Sparkles, Star } from 'lucide-react';
import {
  BEAUTY_STATUS_LABELS,
  REPURCHASE_LABELS,
  type BeautyItem,
} from '../types/beauty';

interface ProductCardProps {
  item: BeautyItem;
  onSelect: (item: BeautyItem) => void;
  onToggleFavorite: (item: BeautyItem, e: React.MouseEvent) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  item,
  onSelect,
  onToggleFavorite,
}) => {
  const showVerdict = item.repurchase === 'holy_grail' || item.repurchase === 'repurchase';

  return (
    <article
      className="bty-card"
      onClick={() => onSelect(item)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
    >
      <div className="bty-card-media">
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={`${item.brand} ${item.name}`}
            className="bty-card-img"
            loading="lazy"
          />
        ) : (
          <div className="bty-card-placeholder">
            <span className="bty-placeholder-cat">{item.category}</span>
            <span className="bty-placeholder-monogram">
              {(item.brand || item.name || 'B').slice(0, 1).toUpperCase()}
            </span>
          </div>
        )}

        <div className="bty-card-top-overlay">
          <span className="bty-code-chip">{item.catalogCode || 'ARC-BTY'}</span>
          <button
            type="button"
            className={`bty-fav-btn ${item.favorite ? 'is-fav' : ''}`}
            onClick={(e) => onToggleFavorite(item, e)}
            aria-label={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Star size={13} fill={item.favorite ? 'currentColor' : 'none'} strokeWidth={1.75} />
          </button>
        </div>

        <div className="bty-card-bottom-overlay">
          <span className={`bty-status-pill is-${item.status}`}>
            {BEAUTY_STATUS_LABELS[item.status]}
          </span>
          {showVerdict && (
            <span className={`bty-verdict-badge is-${item.repurchase}`}>
              {item.repurchase === 'holy_grail' && <Sparkles size={10} strokeWidth={2} />}
              {REPURCHASE_LABELS[item.repurchase as 'holy_grail' | 'repurchase']}
            </span>
          )}
        </div>
      </div>

      <div className="bty-card-body">
        <div className="bty-card-brand">{item.brand || 'Unbranded'}</div>
        <h3 className="bty-card-name">{item.name}</h3>
        <div className="bty-card-meta">
          {item.shade && <span className="bty-card-shade">{item.shade}</span>}
          {item.shade && item.size && <span className="bty-meta-sep">·</span>}
          {item.size && <span className="bty-card-size">{item.size}</span>}
          {!item.shade && !item.size && (
            <span className="bty-card-size">{item.category}</span>
          )}
        </div>
      </div>
    </article>
  );
};
