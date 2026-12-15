import { AlertTriangle, Check, Edit, ExternalLink, Heart, Share2, Trash2, QrCode } from 'lucide-react';

import { useLanguage } from '../i18n/LanguageContext';
import { getLogoForPlatform } from '../lib/display';
import { isUnsecureHttpUrl } from '../lib/security';
import type { VaultItem } from '../types';

interface VaultItemDetailHeaderProps {
  item: VaultItem;
  copiedField: string | null;
  onToggleFavorite: (item: VaultItem) => void | Promise<void>;
  onEdit: () => void;
  onCopyText: (text: string, field: string) => void;
  onDelete: (id: string) => void;
  onSecureShare?: () => void;
}

export default function VaultItemDetailHeader({
  item,
  copiedField,
  onToggleFavorite,
  onEdit,
  onCopyText,
  onDelete,
  onSecureShare,
}: VaultItemDetailHeaderProps) {
  const { t } = useLanguage();
  const logoUrl = getLogoForPlatform(item.title, item.url);

  return (
    <div className="surface-panel surface-panel-highlight rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 animate-fade-in w-full min-w-0 max-w-full">
      <div className="flex items-center gap-3.5 sm:gap-4 flex-1 min-w-0 overflow-hidden">
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-surface-lowest flex items-center justify-center border border-outline-variant/25 shadow-inner overflow-hidden shrink-0">
          {logoUrl ? (
            <img
              alt={`${item.title} Logo`}
              className="w-8 h-8 sm:w-10 sm:h-10 object-contain"
              referrerPolicy="no-referrer"
              src={logoUrl}
            />
          ) : (
            <span className="font-display font-extrabold text-2xl text-brand-primary">
              {item.title.charAt(0).toUpperCase()}
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-on-surface tracking-tight flex items-center gap-2 min-w-0">
            <span className="truncate" title={item.title}>{item.title}</span>
            {item.favorite && <Heart className="w-4.5 h-4.5 fill-red-500 text-red-500 shrink-0" />}
          </h1>
          {item.url && (
            <div className="flex flex-wrap items-center gap-2 mt-1 min-w-0">
              <a
                className="text-brand-primary hover:underline text-xs font-mono flex items-center gap-1 font-semibold min-w-0"
                href={/^https?:\/\//i.test(item.url) ? item.url : `https://${item.url}`}
                target="_blank"
                rel="noreferrer noopener"
                title={item.url}
              >
                <span className="truncate">{item.url}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              {isUnsecureHttpUrl(item.url) && (
                <span
                  data-testid="header-http-insecure-badge"
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md w-fit"
                  title={t('security.httpWarningDesc')}
                >
                  <AlertTriangle className="w-3 h-3 text-amber-400" />
                  <span>{t('security.httpWarning')}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div
        data-testid="vault-item-detail-actions"
        className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap"
      >
        <button
          data-testid="toggle-favorite-button"
          onClick={() => {
            void onToggleFavorite(item);
          }}
          className={`p-2.5 rounded-xl shrink-0 transition-all cursor-pointer border border-outline-variant/20 bg-surface-lowest/90 hover:border-red-500/35 hover:bg-red-500/10 ${
            item.favorite ? 'text-red-500 border-red-500/30 bg-red-500/10' : 'text-on-surface-variant hover:text-red-400'
          }`}
          title={item.favorite ? t('detail.header.removeFavorite') : t('detail.header.addFavorite')}
        >
          <Heart className={`w-4.5 h-4.5 ${item.favorite ? 'fill-red-500' : ''}`} />
        </button>
        <button
          onClick={onEdit}
          className="p-2.5 rounded-xl shrink-0 bg-brand-primary/15 text-brand-primary hover:bg-brand-primary hover:text-brand-on-primary transition-all cursor-pointer border border-brand-primary/30"
          title={t('detail.header.edit')}
        >
          <Edit className="w-4.5 h-4.5" />
        </button>
        <button
          data-testid="secure-share-button"
          onClick={onSecureShare}
          className="p-2.5 rounded-xl shrink-0 bg-surface-lowest/90 text-on-surface-variant hover:text-brand-primary hover:bg-brand-primary/10 hover:border-brand-primary/30 transition-all cursor-pointer border border-outline-variant/20"
          title={t('detail.header.secureShare', 'Secure Share / Güvenli Paylaş')}
        >
          <QrCode className="w-4.5 h-4.5" />
        </button>
        <button
          onClick={() => onCopyText(JSON.stringify(item, null, 2), 'item_export')}
          className="p-2.5 rounded-xl shrink-0 bg-surface-lowest/90 text-on-surface-variant hover:text-brand-primary hover:bg-brand-primary/10 hover:border-brand-primary/30 transition-all cursor-pointer border border-outline-variant/20"
          title={t('detail.header.copyJson')}
        >
          {copiedField === 'item_export' ? (
            <Check className="w-4.5 h-4.5 text-brand-tertiary" />
          ) : (
            <Share2 className="w-4.5 h-4.5" />
          )}
        </button>
        <button
          data-testid="delete-vault-item-button"
          onClick={() => onDelete(item.id)}
          className="p-2.5 rounded-xl shrink-0 bg-surface-lowest/90 text-brand-error hover:bg-brand-error/15 hover:border-brand-error/35 transition-all cursor-pointer border border-outline-variant/20"
          title={t('detail.header.delete')}
        >
          <Trash2 className="w-4.5 h-4.5" />
        </button>
      </div>
    </div>
  );
}
