import { Clock, Copy, Heart, KeyRound, Sparkles, User } from 'lucide-react';
import { memo, useState } from 'react';

import { useLanguage } from '../i18n/LanguageContext';
import type { TranslationKey } from '../i18n/translations';
import { getLogoForPlatform } from '../lib/display';
import { getAvatarToneClass } from '../lib/formatters';
import { getPasswordAgeInDays, getStrengthLabel } from '../lib/security';
import type { FuzzyScore } from '../lib/fuzzySearch';
import type { VaultItem } from '../types';
import { resolveTagColor, TAG_PALETTE } from '../lib/tags';
import SearchHighlight from './SearchHighlight';

export type ViewDensity = 'comfortable' | 'compact';

interface VaultListItemProps {
  item: VaultItem;
  isSelected: boolean;
  onSelect: (item: VaultItem) => void;
  onCopyText?: (text: string, field: string) => void;
  autofillRecommended?: boolean;
  /** Optional match metadata — when present, matched field text is highlighted. */
  match?: FuzzyScore | null;
  /** View density: 'comfortable' (default) or 'compact' for high-density scanning. */
  density?: ViewDensity;
}

const strengthLabelKeys: Record<ReturnType<typeof getStrengthLabel>['label'], TranslationKey> = {
  WEAK: 'vaultItem.strength.weak',
  MEDIUM: 'vaultItem.strength.medium',
  STRONG: 'vaultItem.strength.strong',
  SECURE: 'vaultItem.strength.secure',
};

function VaultListItemContent({
  item,
  isSelected,
  onSelect,
  onCopyText,
  autofillRecommended = false,
  match = null,
  density = 'comfortable',
}: VaultListItemProps) {
  const { t } = useLanguage();
  const [isDragging, setIsDragging] = useState(false);
  const logoUrl = getLogoForPlatform(item.title, item.url);
  const hasPasswordScore = item.category === 'login' || Boolean(item.password && item.password.length > 0);
  const itemStrength = hasPasswordScore ? getStrengthLabel(item.password || '') : null;
  const avatarTone = getAvatarToneClass(item.title || item.id);

  // When the user is searching and the match points to title or
  // username, render those fields with a highlight. Other matched
  // fields (url / notes) are still shown but without highlight, to
  // keep the list scannable.
  const showTitleHighlight = Boolean(match && match.matchedField === 'title' && match.score > 0);
  const showUsernameHighlight = Boolean(
    match && match.matchedField === 'username' && match.score > 0,
  );
  const highlightQuery = match && match.score > 0 ? t('top.search.placeholderActive') : undefined;

  const isCompact = density === 'compact';
  const passwordAge = (item.category === 'login' || Boolean(item.password))
    ? getPasswordAgeInDays(item.updatedAt || item.createdAt)
    : 0;

  return (
    <div
      data-testid="vault-list-item"
      onClick={() => onSelect(item)}
      draggable={true}
      onDragStart={(e) => {
        setIsDragging(true);
        e.dataTransfer.setData('text/plain', item.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragEnd={() => {
        setIsDragging(false);
      }}
      className={`group rounded-xl border flex items-center cursor-pointer transition-all w-full min-w-0 max-w-full overflow-hidden ${
        isCompact ? 'p-2 gap-2 text-xs' : 'p-3 sm:p-3 gap-3'
      } ${
        isDragging ? 'opacity-40 scale-[0.98]' : ''
      } ${
        isSelected
          ? 'surface-panel surface-panel-highlight border-brand-primary/35 bg-brand-primary/10'
          : 'surface-card surface-card-hover border-outline-variant/15 lg:border-transparent lg:bg-transparent hover:border-outline-variant/20 hover:bg-surface-high/80'
      }`}
    >
      {/* Icon / Platform Logo */}
      <div
        className={`flex items-center justify-center border shrink-0 overflow-hidden ${
          logoUrl
            ? 'bg-surface-low border-outline-variant/20'
            : avatarTone
        } ${
          isCompact ? 'w-7 h-7 rounded-md' : 'w-10 h-10 rounded-xl'
        }`}
      >
        {logoUrl ? (
          <img
            alt={`${item.title} logo`}
            className={`${isCompact ? 'w-5 h-5' : 'w-7 h-7'} object-contain`}
            referrerPolicy="no-referrer"
            src={logoUrl}
          />
        ) : (
          <span
            className={`font-display font-bold ${
              isCompact ? 'text-xs' : 'text-sm'
            }`}
          >
            {(item.title || '?').charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      {/* Main Info */}
      <div className="flex-1 min-w-0">
        {isCompact ? (
          // Compact single-line row: Title + Username together
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="font-bold text-xs text-on-surface truncate shrink-0 max-w-[140px] sm:max-w-[200px] leading-tight">
              {showTitleHighlight ? (
                <SearchHighlight
                  text={item.title}
                  matchStart={match?.matchStart ?? -1}
                  matchEnd={match?.matchEnd ?? -1}
                  query={highlightQuery}
                />
              ) : (
                item.title
              )}
            </h3>
            {item.username && (
              <span className="text-on-surface-variant/70 text-[11px] truncate font-mono">
                • {showUsernameHighlight ? (
                  <SearchHighlight
                    text={item.username}
                    matchStart={match?.matchStart ?? -1}
                    matchEnd={match?.matchEnd ?? -1}
                    query={highlightQuery}
                  />
                ) : (
                  item.username
                )}
              </span>
            )}
          </div>
        ) : (
          // Comfortable multi-line row
          <>
            {showTitleHighlight ? (
              <h3 className="font-bold text-sm text-on-surface truncate leading-tight">
                <SearchHighlight
                  text={item.title}
                  matchStart={match?.matchStart ?? -1}
                  matchEnd={match?.matchEnd ?? -1}
                  query={highlightQuery}
                />
              </h3>
            ) : (
              <h3 className="font-bold text-sm text-on-surface truncate leading-tight">{item.title}</h3>
            )}
            {showUsernameHighlight ? (
              <p className="text-on-surface-variant text-xs truncate font-mono mt-0.5">
                <SearchHighlight
                  text={item.username}
                  matchStart={match?.matchStart ?? -1}
                  matchEnd={match?.matchEnd ?? -1}
                  query={highlightQuery}
                />
              </p>
            ) : (
              <p className="text-on-surface-variant text-xs truncate font-mono mt-0.5">{item.username}</p>
            )}
            {item.tags && item.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5" data-testid="item-tag-list">
                {item.tags.map((tag) => {
                  const colorKey = resolveTagColor(tag);
                  const palette = TAG_PALETTE[colorKey] || TAG_PALETTE.slate;
                  return (
                    <span
                      key={tag}
                      className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border ${palette.pill}`}
                    >
                      {tag}
                    </span>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Right side Badges, Hover Quick-Copy & Strength indicator */}
      <div className={`relative shrink-0 flex items-center ${isCompact ? 'gap-1.5' : 'flex-col items-end gap-1.5'}`}>
        {onCopyText && (item.username || item.password) && (
          <div
            className={`hidden lg:flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity ${
              isCompact
                ? 'absolute right-0 top-1/2 -translate-y-1/2 z-10 pointer-events-none group-hover:pointer-events-auto group-focus-within:pointer-events-auto'
                : ''
            }`}
          >
            {item.username && (
              <button
                type="button"
                data-testid="vault-item-quick-copy-user"
                onClick={(e) => {
                  e.stopPropagation();
                  onCopyText(item.username, `quick_user_${item.id}`);
                }}
                title={`${t('loginDetail.copy')} (${t('loginDetail.username')})`}
                aria-label={`${t('loginDetail.copy')} ${t('loginDetail.username')}`}
                className="p-1 rounded-md bg-surface-low border border-outline-variant/25 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/40 shadow-sm transition-colors cursor-pointer"
              >
                <User className="w-3 h-3" />
              </button>
            )}
            {item.password && (
              <button
                type="button"
                data-testid="vault-item-quick-copy-password"
                onClick={(e) => {
                  e.stopPropagation();
                  onCopyText(item.password ?? '', `quick_pass_${item.id}`);
                }}
                title={`${t('loginDetail.copy')} (${t('loginDetail.password')})`}
                aria-label={`${t('loginDetail.copy')} ${t('loginDetail.password')}`}
                className="p-1 rounded-md bg-surface-low border border-outline-variant/25 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/40 shadow-sm transition-colors cursor-pointer"
              >
                {item.category === 'login' ? <KeyRound className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              </button>
            )}
          </div>
        )}
        <div
          className={`flex items-center gap-1.5 transition-opacity ${
            isCompact && onCopyText && (item.username || item.password)
              ? 'lg:group-hover:opacity-0 lg:group-focus-within:opacity-0'
              : ''
          }`}
        >
          {autofillRecommended && (
            <span
              data-testid="autofill-recommended-badge"
              className="inline-flex items-center gap-1 rounded-md border border-brand-primary/20 bg-brand-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-brand-primary"
              title={t('autofill.recommended')}
            >
              <Sparkles className="h-2.5 w-2.5" />
              {!isCompact && <span>{t('autofill.recommended')}</span>}
            </span>
          )}
          {item.favorite && <Heart className="w-3 h-3 fill-red-500 text-red-500 shrink-0" />}
          {passwordAge >= 90 && (
            <span
              data-testid="item-old-password-indicator"
              title={passwordAge >= 180 ? t('passwordAge.warning180') : t('passwordAge.warning90')}
              className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                passwordAge >= 180
                  ? 'text-red-400 bg-red-400/10 border border-red-500/20'
                  : 'text-amber-400 bg-amber-400/10 border border-amber-500/20'
              }`}
            >
              <Clock className="w-2.5 h-2.5" />
              {!isCompact && <span>{passwordAge >= 180 ? '180d+' : '90d+'}</span>}
            </span>
          )}
          {itemStrength && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider ${itemStrength.colorClass}`}
            >
              {t(strengthLabelKeys[itemStrength.label])}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// Memoize VaultListItem to prevent unnecessary re-renders on large list imports (600+ items).
// Only re-renders if item, isSelected, density, or onSelect actually change.
export default memo(VaultListItemContent, (prevProps, nextProps) => {
  return (
    prevProps.item.id === nextProps.item.id &&
    prevProps.item.title === nextProps.item.title &&
    prevProps.item.username === nextProps.item.username &&
    prevProps.item.favorite === nextProps.item.favorite &&
    prevProps.item.password === nextProps.item.password &&
    prevProps.item.updatedAt === nextProps.item.updatedAt &&
    prevProps.item.createdAt === nextProps.item.createdAt &&
    prevProps.item.folderId === nextProps.item.folderId &&
    JSON.stringify(prevProps.item.tags) === JSON.stringify(nextProps.item.tags) &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.density === nextProps.density &&
    prevProps.autofillRecommended === nextProps.autofillRecommended &&
    prevProps.onSelect === nextProps.onSelect &&
    (prevProps.match?.score ?? 0) === (nextProps.match?.score ?? 0) &&
    prevProps.match?.matchedField === nextProps.match?.matchedField &&
    prevProps.match?.matchStart === nextProps.match?.matchStart &&
    prevProps.match?.matchEnd === nextProps.match?.matchEnd
  );
});
