import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Plus, Trash2, X } from 'lucide-react';
import {
  ROUTINE_TIMES,
  type BeautyItem,
  type BeautyRoutine,
  type RoutineStep,
  type RoutineTimeOfDay,
} from '../types/beauty';

interface RoutineFormModalProps {
  initialRoutine?: BeautyRoutine | null;
  items: BeautyItem[];
  nextSortOrder: number;
  onClose: () => void;
  onSave: (routine: BeautyRoutine) => Promise<void> | void;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyStep(): RoutineStep {
  return {
    id: generateId('step'),
    label: '',
    productIds: [],
    frequency: 'Daily',
    notes: '',
  };
}

export const RoutineFormModal: React.FC<RoutineFormModalProps> = ({
  initialRoutine,
  items,
  nextSortOrder,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(initialRoutine);
  const [name, setName] = useState(initialRoutine?.name || '');
  const [timeOfDay, setTimeOfDay] = useState<RoutineTimeOfDay>(
    initialRoutine?.timeOfDay || 'Morning'
  );
  const [description, setDescription] = useState(initialRoutine?.description || '');
  const [steps, setSteps] = useState<RoutineStep[]>(() =>
    initialRoutine?.steps?.length ? initialRoutine.steps.map((s) => ({ ...s, productIds: [...s.productIds] })) : [createEmptyStep()]
  );
  const [openPickerStepId, setOpenPickerStepId] = useState<string | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const updateStep = (stepId: string, patch: Partial<RoutineStep>) => {
    setSteps((prev) => prev.map((s) => (s.id === stepId ? { ...s, ...patch } : s)));
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeStep = (stepId: string) => {
    setSteps((prev) => prev.filter((s) => s.id !== stepId));
    if (openPickerStepId === stepId) {
      setOpenPickerStepId(null);
    }
  };

  const toggleProductInStep = (stepId: string, productId: string) => {
    setSteps((prev) =>
      prev.map((s) => {
        if (s.id !== stepId) return s;
        const exists = s.productIds.includes(productId);
        return {
          ...s,
          productIds: exists
            ? s.productIds.filter((id) => id !== productId)
            : [...s.productIds, productId],
        };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Routine name is required.');
      return;
    }

    const cleanedSteps = steps
      .map((s) => ({
        ...s,
        label: s.label.trim(),
        frequency: s.frequency?.trim() || '',
        notes: s.notes?.trim() || '',
      }))
      .filter((s) => s.label.length > 0 || s.productIds.length > 0);

    setSaving(true);
    setError('');
    const now = new Date().toISOString();

    const routineToSave: BeautyRoutine = {
      id: initialRoutine?.id || generateId('rtn'),
      userId: initialRoutine?.userId,
      name: name.trim(),
      timeOfDay,
      description: description.trim(),
      steps: cleanedSteps.map((s, idx) => ({
        ...s,
        label: s.label || `Step ${idx + 1}`,
      })),
      sortOrder: initialRoutine?.sortOrder ?? nextSortOrder,
      createdAt: initialRoutine?.createdAt || now,
      updatedAt: now,
    };

    try {
      await onSave(routineToSave);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save routine.');
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = items.filter((item) => {
    if (!pickerQuery.trim()) return true;
    const q = pickerQuery.toLowerCase();
    return (
      item.brand.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.shade.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="bty-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="bty-modal bty-modal-form" onClick={(e) => e.stopPropagation()}>
        <div className="bty-modal-header">
          <span className="bty-mono-overline">
            {isEditing ? 'EDIT ROUTINE' : 'NEW ROUTINE'}
          </span>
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

              <div className="bty-field-grid">
                <label className="bty-field">
                  <span>Routine Name *</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Morning Skincare"
                    required
                  />
                </label>

                <label className="bty-field">
                  <span>Time / Focus</span>
                  <select
                    value={timeOfDay}
                    onChange={(e) => setTimeOfDay(e.target.value as RoutineTimeOfDay)}
                  >
                    {ROUTINE_TIMES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="bty-field">
                <span>Description</span>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short editorial summary of this routine..."
                />
              </label>

              <div className="bty-steps-editor">
                <div className="bty-steps-editor-head">
                  <span className="bty-section-overline">ORDERED STEPS ({steps.length})</span>
                  <button
                    type="button"
                    className="bty-btn-outline is-compact"
                    onClick={() => setSteps((prev) => [...prev, createEmptyStep()])}
                  >
                    <Plus size={12} />
                    <span>Add Step</span>
                  </button>
                </div>

                {steps.map((step, index) => {
                  const isPickerOpen = openPickerStepId === step.id;
                  const linkedProducts = step.productIds
                    .map((id) => items.find((i) => i.id === id))
                    .filter((p): p is BeautyItem => Boolean(p));

                  return (
                    <div key={step.id} className="bty-step-editor-card">
                      <div className="bty-step-editor-top">
                        <span className="bty-step-num">
                          {String(index + 1).padStart(2, '0')}
                        </span>

                        <div className="bty-step-editor-controls">
                          <button
                            type="button"
                            className="bty-icon-btn is-sm"
                            onClick={() => moveStep(index, -1)}
                            disabled={index === 0}
                            aria-label="Move step up"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            className="bty-icon-btn is-sm"
                            onClick={() => moveStep(index, 1)}
                            disabled={index === steps.length - 1}
                            aria-label="Move step down"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            className="bty-icon-btn is-sm is-danger"
                            onClick={() => removeStep(step.id)}
                            aria-label="Remove step"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                      <div className="bty-field-grid">
                        <label className="bty-field">
                          <span>Step Label</span>
                          <input
                            type="text"
                            value={step.label}
                            onChange={(e) => updateStep(step.id, { label: e.target.value })}
                            placeholder="e.g. Cleanse, Tone, SPF"
                          />
                        </label>

                        <label className="bty-field">
                          <span>Frequency</span>
                          <input
                            type="text"
                            value={step.frequency || ''}
                            onChange={(e) => updateStep(step.id, { frequency: e.target.value })}
                            placeholder="e.g. Daily, 2× Weekly"
                          />
                        </label>
                      </div>

                      <label className="bty-field">
                        <span>Step Notes</span>
                        <input
                          type="text"
                          value={step.notes || ''}
                          onChange={(e) => updateStep(step.id, { notes: e.target.value })}
                          placeholder="Optional technique or timing note..."
                        />
                      </label>

                      <div className="bty-step-picker-wrap">
                        <div className="bty-step-linked-list">
                          {linkedProducts.map((prod) => (
                            <span key={prod.id} className="bty-selected-prod-pill">
                              <span>
                                <em>{prod.brand}</em> {prod.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleProductInStep(step.id, prod.id)}
                                aria-label={`Unlink ${prod.name}`}
                              >
                                <X size={11} />
                              </button>
                            </span>
                          ))}
                          <button
                            type="button"
                            className="bty-link-prod-btn"
                            onClick={() => {
                              setOpenPickerStepId(isPickerOpen ? null : step.id);
                              setPickerQuery('');
                            }}
                          >
                            <Plus size={11} />
                            <span>{isPickerOpen ? 'Done Picking' : 'Link Products'}</span>
                          </button>
                        </div>

                        {isPickerOpen && (
                          <div className="bty-product-picker">
                            <input
                              type="text"
                              className="bty-picker-search"
                              value={pickerQuery}
                              onChange={(e) => setPickerQuery(e.target.value)}
                              placeholder="Filter inventory by brand or product..."
                            />
                            {filteredItems.length === 0 ? (
                              <div className="bty-picker-empty">
                                No matching products in inventory.
                              </div>
                            ) : (
                              <div className="bty-picker-list">
                                {filteredItems.map((item) => {
                                  const selected = step.productIds.includes(item.id);
                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      className={`bty-picker-option ${selected ? 'is-selected' : ''}`}
                                      onClick={() => toggleProductInStep(step.id, item.id)}
                                    >
                                      <span className="bty-picker-check">
                                        {selected && <Check size={11} strokeWidth={2.5} />}
                                      </span>
                                      <span className="bty-picker-brand">
                                        {item.brand || 'Unbranded'}
                                      </span>
                                      <span className="bty-picker-name">
                                        {item.name}
                                        {item.shade ? ` (${item.shade})` : ''}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bty-modal-footer">
            <button type="button" className="bty-btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="bty-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEditing ? 'Save Routine' : 'Create Routine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
