import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Plus, Search, Sparkles, Star, X } from 'lucide-react';
import {
  BEAUTY_CATEGORIES,
  BEAUTY_STATUS_LABELS,
  ROUTINE_TIMES,
  type BeautyCategory,
  type BeautyItem,
  type BeautyLogEntry,
  type BeautyRoutine,
  type BeautyStatus,
  type BeautyTab,
  type RoutineTimeOfDay,
} from './types/beauty';
import {
  deleteCachedItem,
  deleteCachedRoutine,
  getCachedItems,
  getCachedRoutines,
  getNextCatalogCode,
  putCachedItem,
  putCachedRoutine,
  setCachedItems,
  setCachedRoutines,
} from './lib/idb';
import {
  deleteCloudItem,
  deleteCloudLog,
  deleteCloudRoutine,
  fetchCloudItems,
  fetchCloudLogs,
  fetchCloudRoutines,
  getAuthSession,
  loadLocalLogs,
  onAuthStateChange,
  saveLocalLogs,
  upsertCloudItem,
  upsertCloudLog,
  upsertCloudRoutine,
} from './lib/supabase';
import { SAMPLE_ITEMS, SAMPLE_ROUTINES } from './data/sampleData';
import { TopBar } from './components/TopBar';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductFormModal } from './components/ProductFormModal';
import { RoutineCard } from './components/RoutineCard';
import { RoutineFormModal } from './components/RoutineFormModal';
import { BeautyLogView } from './components/BeautyLogView';
import { AccountModal } from './components/AccountModal';
import './styles/beauty.scss';

export interface BeautyAppProps {
  embedded?: boolean;
}

export const App: React.FC<BeautyAppProps> = ({ embedded = false }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<BeautyTab>('inventory');
  const [items, setItems] = useState<BeautyItem[]>([]);
  const [routines, setRoutines] = useState<BeautyRoutine[]>([]);
  const [logs, setLogs] = useState<BeautyLogEntry[]>(() => loadLocalLogs());
  const [isLoading, setIsLoading] = useState(true);

  // Inventory filters
  const [selectedCategory, setSelectedCategory] = useState<'All' | BeautyCategory>('All');
  const [selectedStatus, setSelectedStatus] = useState<'all' | BeautyStatus>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Routine filters
  const [selectedTimeOfDay, setSelectedTimeOfDay] = useState<'All' | RoutineTimeOfDay>('All');

  // Modals
  const [viewingItem, setViewingItem] = useState<BeautyItem | null>(null);
  const [editingItem, setEditingItem] = useState<BeautyItem | null>(null);
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<BeautyRoutine | null>(null);
  const [isRoutineFormOpen, setIsRoutineFormOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);

  const isAuthenticated = Boolean(session?.user);

  // Auth lifecycle
  useEffect(() => {
    let mounted = true;
    getAuthSession().then((initialSession) => {
      if (!mounted) return;
      setSession(initialSession);
      setAuthReady(true);
    });

    const unsubscribe = onAuthStateChange((newSession) => {
      if (!mounted) return;
      setSession(newSession);
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // Load data: IndexedDB cache -> Cloud REST sync when authenticated; starter sample data when unauthenticated
  const loadData = useCallback(async (authed: boolean) => {
    setIsLoading(true);
    if (!authed) {
      setItems(SAMPLE_ITEMS);
      setRoutines(SAMPLE_ROUTINES);
      setLogs([]);
      setIsLoading(false);
      return;
    }

    // 1. Instant load from IndexedDB cache
    const [cachedItems, cachedRoutines] = await Promise.all([
      getCachedItems(),
      getCachedRoutines(),
    ]);
    setItems(cachedItems);
    setRoutines(cachedRoutines);
    setIsLoading(false);

    // 2. Sync fresh state from cloud REST
    const [remoteItems, remoteRoutines, remoteLogs] = await Promise.all([
      fetchCloudItems(),
      fetchCloudRoutines(),
      fetchCloudLogs(),
    ]);

    if (remoteItems !== null) {
      setItems(remoteItems);
      await setCachedItems(remoteItems);
    }
    if (remoteRoutines !== null) {
      setRoutines(remoteRoutines);
      await setCachedRoutines(remoteRoutines);
    }
    if (remoteLogs !== null) {
      setLogs(remoteLogs);
      saveLocalLogs(remoteLogs);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    loadData(isAuthenticated);
  }, [authReady, isAuthenticated, loadData]);

  // Reset scroll when switching tabs
  useEffect(() => {
    if (!embedded) {
      window.scrollTo(0, 0);
    }
  }, [activeTab, embedded]);

  const itemsById = useMemo(() => {
    const map = new Map<string, BeautyItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const nextCatalogCode = useMemo(() => getNextCatalogCode(items), [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (selectedStatus !== 'all' && item.status !== selectedStatus) return false;
      if (favoritesOnly && !item.favorite) return false;
      if (q) {
        const haystack = `${item.catalogCode} ${item.brand} ${item.name} ${item.shade} ${item.notes} ${item.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedCategory, selectedStatus, favoritesOnly, searchQuery]);

  const filteredRoutines = useMemo(() => {
    if (selectedTimeOfDay === 'All') return routines;
    return routines.filter((r) => r.timeOfDay === selectedTimeOfDay);
  }, [routines, selectedTimeOfDay]);

  // --- Product Handlers ---

  const handleSaveItem = async (itemToSave: BeautyItem) => {
    setItems((prev) => {
      const exists = prev.some((i) => i.id === itemToSave.id);
      return exists
        ? prev.map((i) => (i.id === itemToSave.id ? itemToSave : i))
        : [itemToSave, ...prev];
    });

    if (viewingItem && viewingItem.id === itemToSave.id) {
      setViewingItem(itemToSave);
    }

    if (isAuthenticated) {
      await putCachedItem(itemToSave);
      await upsertCloudItem(itemToSave);
    }
  };

  const handleDeleteItem = async (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    setViewingItem(null);

    if (isAuthenticated) {
      await deleteCachedItem(id);
      await deleteCloudItem(id);
    }
  };

  const handleToggleFavorite = async (item: BeautyItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated: BeautyItem = {
      ...item,
      favorite: !item.favorite,
      updatedAt: new Date().toISOString(),
    };
    await handleSaveItem(updated);
  };

  // --- Routine Handlers ---

  const handleSaveRoutine = async (routineToSave: BeautyRoutine) => {
    setRoutines((prev) => {
      const exists = prev.some((r) => r.id === routineToSave.id);
      const next = exists
        ? prev.map((r) => (r.id === routineToSave.id ? routineToSave : r))
        : [...prev, routineToSave];
      return next.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    });

    if (isAuthenticated) {
      await putCachedRoutine(routineToSave);
      await upsertCloudRoutine(routineToSave);
    }
  };

  const handleDeleteRoutine = async (id: string) => {
    setRoutines((prev) => prev.filter((r) => r.id !== id));

    if (isAuthenticated) {
      await deleteCachedRoutine(id);
      await deleteCloudRoutine(id);
    }
  };

  const handleSaveLog = async (entryToSave: BeautyLogEntry) => {
    setLogs((prev) => {
      const exists = prev.some((l) => l.id === entryToSave.id);
      const next = exists
        ? prev.map((l) => (l.id === entryToSave.id ? entryToSave : l))
        : [entryToSave, ...prev];
      saveLocalLogs(next);
      return next;
    });
    if (isAuthenticated) {
      await upsertCloudLog(entryToSave);
    }
  };

  const handleDeleteLog = async (id: string) => {
    setLogs((prev) => {
      const next = prev.filter((l) => l.id !== id);
      saveLocalLogs(next);
      return next;
    });
    if (isAuthenticated) {
      await deleteCloudLog(id);
    }
  };

  const handlePrimaryAdd = () => {
    if (activeTab === 'inventory') {
      setEditingItem(null);
      setIsProductFormOpen(true);
    } else {
      setEditingRoutine(null);
      setIsRoutineFormOpen(true);
    }
  };

  const hasActiveInventoryFilters =
    selectedCategory !== 'All' ||
    selectedStatus !== 'all' ||
    favoritesOnly ||
    searchQuery.trim().length > 0;

  return (
    <div className={`beauty-app ${embedded ? 'is-embedded' : ''}`}>
      <TopBar
        embedded={embedded}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        itemCount={items.length}
        routineCount={routines.length}
        logCount={logs.filter((l) => l.kind !== 'derm_note').length}
        isAuthenticated={isAuthenticated}
        onAddClick={handlePrimaryAdd}
        onAccountClick={() => setIsAccountOpen(true)}
      />

      {authReady && !isAuthenticated && (
        <div className="bty-sample-banner">
          <div className="bty-sample-banner-inner">
            <span className="bty-sample-banner-text">
              <Sparkles size={13} />
              Previewing curated sample archive. Sign in to build and sync your personal beauty
              inventory.
            </span>
            <button
              type="button"
              className="bty-sample-signin-btn"
              onClick={() => setIsAccountOpen(true)}
            >
              Sign In
            </button>
          </div>
        </div>
      )}

      <main className="bty-main">
        {activeTab === 'inventory' ? (
          <section className="bty-inventory-view" aria-label="Beauty inventory">
            {/* Editorial Filter Bar */}
            <div className="bty-toolbar">
              <div className="bty-category-pills" role="tablist" aria-label="Categories">
                {(['All', ...BEAUTY_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={selectedCategory === cat}
                    className={`bty-pill ${selectedCategory === cat ? 'is-active' : ''}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="bty-toolbar-secondary">
                <div className="bty-segmented" role="group" aria-label="Product status">
                  {(['all', 'in_use', 'wishlist', 'finished'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`bty-seg-btn ${selectedStatus === st ? 'is-active' : ''}`}
                      onClick={() => setSelectedStatus(st)}
                    >
                      {st === 'all' ? 'All' : BEAUTY_STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>

                <div className="bty-search-and-fav">
                  <button
                    type="button"
                    className={`bty-fav-filter-btn ${favoritesOnly ? 'is-active' : ''}`}
                    onClick={() => setFavoritesOnly((prev) => !prev)}
                    aria-pressed={favoritesOnly}
                    title="Favorites only"
                  >
                    <Star size={13} fill={favoritesOnly ? 'currentColor' : 'none'} />
                    <span>Favorites</span>
                  </button>

                  <div className="bty-search-box">
                    <Search size={13} className="bty-search-icon" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search brand, product, shade, notes..."
                      aria-label="Search beauty inventory"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="bty-search-clear"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Grid or Empty State */}
            {isLoading ? (
              <div className="bty-empty-state">
                <span className="bty-mono-overline">LOADING ARCHIVE...</span>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="bty-empty-state">
                {items.length === 0 && isAuthenticated ? (
                  <>
                    <div className="bty-empty-code">VOL. 02 // BEAUTY</div>
                    <h2 className="bty-empty-title">Your Beauty Archive is Empty</h2>
                    <p className="bty-empty-desc">
                      Catalog your skincare, makeup, haircare, and fragrance pieces with shade
                      notes, PAO dates, and repurchase verdicts.
                    </p>
                    <button
                      type="button"
                      className="bty-btn-primary"
                      onClick={() => {
                        setEditingItem(null);
                        setIsProductFormOpen(true);
                      }}
                    >
                      <Plus size={14} />
                      <span>Add First Product</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="bty-empty-code">NO MATCHES</div>
                    <h2 className="bty-empty-title">No products match your current filters</h2>
                    {hasActiveInventoryFilters && (
                      <button
                        type="button"
                        className="bty-btn-outline"
                        onClick={() => {
                          setSelectedCategory('All');
                          setSelectedStatus('all');
                          setFavoritesOnly(false);
                          setSearchQuery('');
                        }}
                      >
                        Reset Filters
                      </button>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="bty-grid">
                {filteredItems.map((item) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    onSelect={setViewingItem}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
            )}
          </section>
        ) : activeTab === 'routines' ? (
          <section className="bty-routines-view" aria-label="Beauty routines">
            <div className="bty-toolbar bty-routines-toolbar">
              <div className="bty-category-pills" role="tablist" aria-label="Routine focus">
                {(['All', ...ROUTINE_TIMES] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={selectedTimeOfDay === t}
                    className={`bty-pill ${selectedTimeOfDay === t ? 'is-active' : ''}`}
                    onClick={() => setSelectedTimeOfDay(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <div className="bty-empty-state">
                <span className="bty-mono-overline">LOADING ROUTINES...</span>
              </div>
            ) : filteredRoutines.length === 0 ? (
              <div className="bty-empty-state">
                {routines.length === 0 && isAuthenticated ? (
                  <>
                    <div className="bty-empty-code">VOL. 02 // ROUTINES</div>
                    <h2 className="bty-empty-title">No Routines Yet</h2>
                    <p className="bty-empty-desc">
                      Build step-by-step Morning Skincare, Evening Skincare, Everyday Makeup, or
                      Hair Wash Day sheets linked directly to your inventory.
                    </p>
                    <button
                      type="button"
                      className="bty-btn-primary"
                      onClick={() => {
                        setEditingRoutine(null);
                        setIsRoutineFormOpen(true);
                      }}
                    >
                      <Plus size={14} />
                      <span>Create First Routine</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="bty-empty-code">NO ROUTINES</div>
                    <h2 className="bty-empty-title">
                      No {selectedTimeOfDay.toLowerCase()} routines yet
                    </h2>
                    <button
                      type="button"
                      className="bty-btn-outline"
                      onClick={() => setSelectedTimeOfDay('All')}
                    >
                      Show All Routines
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="bty-routines-grid">
                {filteredRoutines.map((routine) => (
                  <RoutineCard
                    key={routine.id}
                    routine={routine}
                    itemsById={itemsById}
                    onEdit={(r) => {
                      setEditingRoutine(r);
                      setIsRoutineFormOpen(true);
                    }}
                    onDelete={handleDeleteRoutine}
                    onSelectProduct={(prod) => setViewingItem(prod)}
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          <BeautyLogView
            logs={logs}
            isAuthenticated={isAuthenticated}
            onSaveLog={handleSaveLog}
            onDeleteLog={handleDeleteLog}
          />
        )}
      </main>

      {/* Modals */}
      {viewingItem && (
        <ProductDetailModal
          item={viewingItem}
          routines={routines}
          onClose={() => setViewingItem(null)}
          onEdit={(item) => {
            setViewingItem(null);
            setEditingItem(item);
            setIsProductFormOpen(true);
          }}
          onDelete={handleDeleteItem}
          onToggleFavorite={handleToggleFavorite}
          onSelectRoutine={() => {
            setViewingItem(null);
            setActiveTab('routines');
          }}
        />
      )}

      {isProductFormOpen && (
        <ProductFormModal
          initialItem={editingItem}
          nextCatalogCode={nextCatalogCode}
          isAuthenticated={isAuthenticated}
          onClose={() => {
            setIsProductFormOpen(false);
            setEditingItem(null);
          }}
          onSave={handleSaveItem}
        />
      )}

      {isRoutineFormOpen && (
        <RoutineFormModal
          initialRoutine={editingRoutine}
          items={items}
          nextSortOrder={routines.length}
          onClose={() => {
            setIsRoutineFormOpen(false);
            setEditingRoutine(null);
          }}
          onSave={handleSaveRoutine}
        />
      )}

      {isAccountOpen && (
        <AccountModal
          session={session}
          onClose={() => setIsAccountOpen(false)}
          onAuthUpdated={(newSession) => setSession(newSession)}
        />
      )}
    </div>
  );
};

export default App;
