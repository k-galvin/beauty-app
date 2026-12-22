import React from 'react';
import { Plus, User } from 'lucide-react';
import type { BeautyTab } from '../types/beauty';

interface TopBarProps {
  embedded: boolean;
  activeTab: BeautyTab;
  onTabChange: (tab: BeautyTab) => void;
  itemCount: number;
  routineCount: number;
  logCount: number;
  isAuthenticated: boolean;
  onAddClick: () => void;
  onAccountClick: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  embedded,
  activeTab,
  onTabChange,
  itemCount,
  routineCount,
  logCount,
  isAuthenticated,
  onAddClick,
  onAccountClick,
}) => {
  return (
    <header className={`bty-topbar ${embedded ? 'is-embedded' : ''}`}>
      {embedded && <span className="bty-mobile-title">BEAUTY</span>}

      <div className="bty-topbar-left">
        {!embedded && (
          <div className="bty-brand">
            <span className="bty-brand-dot" />
            <span className="bty-brand-name">ARCHIVAL</span>
            <span className="bty-brand-sep">//</span>
            <span className="bty-brand-sub">BEAUTY</span>
          </div>
        )}

        <nav className="bty-tabs" aria-label="Beauty sections">
          <button
            type="button"
            className={`bty-tab ${activeTab === 'inventory' ? 'is-active' : ''}`}
            onClick={() => onTabChange('inventory')}
          >
            <span>Inventory</span>
            <span className="bty-tab-count">{itemCount}</span>
          </button>
          <button
            type="button"
            className={`bty-tab ${activeTab === 'routines' ? 'is-active' : ''}`}
            onClick={() => onTabChange('routines')}
          >
            <span>Routines</span>
            <span className="bty-tab-count">{routineCount}</span>
          </button>
          <button
            type="button"
            className={`bty-tab ${activeTab === 'log' ? 'is-active' : ''}`}
            onClick={() => onTabChange('log')}
          >
            <span>Skin &amp; Hair Log</span>
            <span className="bty-tab-count">{logCount}</span>
          </button>
        </nav>
      </div>

      <div className="bty-topbar-right">
        {activeTab !== 'log' && (
          <button type="button" className="bty-btn-primary" onClick={onAddClick}>
            <Plus size={14} strokeWidth={2} />
            <span>{activeTab === 'inventory' ? 'Add Product' : 'New Routine'}</span>
          </button>
        )}

        <button
          type="button"
          className={`bty-account-btn ${isAuthenticated ? 'is-connected' : ''} ${
            embedded ? 'bty-hide-mobile' : ''
          }`}
          onClick={onAccountClick}
          title={isAuthenticated ? 'Account & Cloud Sync' : 'Sign in to sync'}
          aria-label={isAuthenticated ? 'Account & Cloud Sync' : 'Sign in'}
        >
          <User size={14} strokeWidth={1.75} />
          <span className="bty-account-label">{isAuthenticated ? 'Synced' : 'Sign In'}</span>
          {isAuthenticated && <span className="bty-sync-dot" aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
};
