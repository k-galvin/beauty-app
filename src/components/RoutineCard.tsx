import React from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import type { BeautyItem, BeautyRoutine } from '../types/beauty';

interface RoutineCardProps {
  routine: BeautyRoutine;
  itemsById: Map<string, BeautyItem>;
  onEdit: (routine: BeautyRoutine) => void;
  onDelete: (id: string) => void;
  onSelectProduct: (item: BeautyItem) => void;
}

export const RoutineCard: React.FC<RoutineCardProps> = ({
  routine,
  itemsById,
  onEdit,
  onDelete,
  onSelectProduct,
}) => {
  const handleDelete = () => {
    if (window.confirm(`Delete routine "${routine.name}"?`)) {
      onDelete(routine.id);
    }
  };

  return (
    <article className="bty-routine-sheet">
      <div className="bty-routine-header">
        <div className="bty-routine-title-block">
          <div className="bty-routine-overline">
            <span className="bty-routine-dot" />
            <span>{routine.timeOfDay}</span>
            <span className="bty-meta-sep">/</span>
            <span>
              {routine.steps.length} {routine.steps.length === 1 ? 'STEP' : 'STEPS'}
            </span>
          </div>
          <h3 className="bty-routine-name">{routine.name}</h3>
          {routine.description && (
            <p className="bty-routine-desc">{routine.description}</p>
          )}
        </div>

        <div className="bty-routine-actions">
          <button
            type="button"
            className="bty-icon-btn"
            onClick={() => onEdit(routine)}
            aria-label={`Edit ${routine.name}`}
          >
            <Edit3 size={14} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="bty-icon-btn is-danger"
            onClick={handleDelete}
            aria-label={`Delete ${routine.name}`}
          >
            <Trash2 size={14} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {routine.steps.length === 0 ? (
        <div className="bty-routine-empty">
          No steps yet. Edit this routine to add ordered steps and link products.
        </div>
      ) : (
        <ol className="bty-routine-steps">
          {routine.steps.map((step, index) => {
            const linkedProducts = step.productIds
              .map((pid) => itemsById.get(pid))
              .filter((p): p is BeautyItem => Boolean(p));

            return (
              <li key={step.id} className="bty-step-row">
                <div className="bty-step-num">
                  {String(index + 1).padStart(2, '0')}
                </div>

                <div className="bty-step-content">
                  <div className="bty-step-head">
                    <span className="bty-step-label">{step.label}</span>
                    {step.frequency && (
                      <span className="bty-step-freq">{step.frequency}</span>
                    )}
                  </div>

                  {step.notes && <p className="bty-step-notes">{step.notes}</p>}

                  {linkedProducts.length > 0 && (
                    <div className="bty-step-products">
                      {linkedProducts.map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          className="bty-step-product-chip"
                          onClick={() => onSelectProduct(product)}
                        >
                          <div className="bty-step-thumb">
                            {product.imageUrl ? (
                              <img src={product.imageUrl} alt={product.name} />
                            ) : (
                              <span>
                                {(product.brand || product.name || 'B')
                                  .slice(0, 1)
                                  .toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="bty-step-product-info">
                            <span className="bty-step-product-brand">
                              {product.brand || 'Unbranded'}
                            </span>
                            <span className="bty-step-product-name">
                              {product.name}
                              {product.shade ? ` — ${product.shade}` : ''}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </article>
  );
};
