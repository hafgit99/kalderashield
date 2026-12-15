import { Trash2 } from 'lucide-react';
import { Fragment, useState } from 'react';

import { useLanguage } from '../i18n/LanguageContext';
import type { VaultItem } from '../types';
import TrashEmptyState from './TrashEmptyState';
import TrashInfoBanner from './TrashInfoBanner';
import TrashItemCard from './TrashItemCard';

interface TrashWorkspaceProps {
  items: VaultItem[];
  onEmptyTrash: () => void;
  onRestore: (item: VaultItem) => void;
  onDeletePermanently: (item: VaultItem) => void;
}

export default function TrashWorkspace({
  items,
  onEmptyTrash,
  onRestore,
  onDeletePermanently,
}: TrashWorkspaceProps) {
  const { t } = useLanguage();
  const [visibleCount, setVisibleCount] = useState(80);

  const displayedItems = items.slice(0, visibleCount);

  return (
    <div
      data-testid="trash-workspace"
      className="flex-1 overflow-y-auto scrollbar-hide max-w-6xl mx-auto w-full space-y-4 sm:space-y-5 animate-fade-in pb-6"
    >
      <div className="surface-panel surface-panel-highlight rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-brand-error/12 border border-brand-error/25 flex items-center justify-center text-brand-error shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-extrabold text-on-surface tracking-tight flex items-center gap-2.5">
              <span>{t('trash.workspace.title')}</span>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-surface-high border border-outline-variant/20 text-on-surface-variant tabular-nums">
                {items.length}
              </span>
            </h1>
            <p className="hidden sm:block text-on-surface-variant text-xs mt-0.5">
              {t('trash.workspace.description')}
            </p>
          </div>
        </div>

        {items.length > 0 && (
          <button
            data-testid="empty-trash-button"
            onClick={onEmptyTrash}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-error/12 hover:bg-brand-error/20 border border-brand-error/30 text-brand-error rounded-xl font-bold text-xs transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t('trash.workspace.emptyTrash')}</span>
          </button>
        )}
      </div>

      <TrashInfoBanner />

      {items.length === 0 ? (
        <TrashEmptyState />
      ) : (
        <div className="space-y-3 sm:space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {displayedItems.map((item) => (
              <Fragment key={item.id}>
                <TrashItemCard
                  item={item}
                  onRestore={onRestore}
                  onDeletePermanently={onDeletePermanently}
                />
              </Fragment>
            ))}
          </div>

          {items.length > visibleCount && (
            <button
              onClick={() => setVisibleCount((prev) => Math.min(prev + 100, items.length))}
              className="w-full py-2.5 mt-4 text-xs font-bold bg-surface-low hover:bg-surface-medium border border-outline-variant/10 hover:border-outline-variant/20 rounded-xl transition-all cursor-pointer text-brand-primary flex justify-center items-center gap-1 shadow-sm"
            >
              <span>{t('common.loadMore', 'Daha Fazla Göster') || 'Load More'}</span>
              <span className="opacity-60">({items.length - visibleCount})</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
