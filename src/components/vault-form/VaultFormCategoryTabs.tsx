/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CreditCard, FileText, Fingerprint, KeyRound, User } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';


export type VaultFormCategory = 'login' | 'card' | 'passkey' | 'identity' | 'secure_note';

interface VaultFormCategoryTabsProps {
  category: VaultFormCategory;
  onCategoryChange: (category: VaultFormCategory) => void;
}

const categoryTabs = [
  { id: 'login', testId: 'vault-item-category-login', labelKey: 'vaultForm.category.login', Icon: KeyRound },
  { id: 'card', testId: 'vault-item-category-card', labelKey: 'vaultForm.category.card', Icon: CreditCard },
  { id: 'passkey', testId: 'vault-item-category-passkey', labelKey: 'vaultForm.category.passkey', Icon: Fingerprint },
  { id: 'identity', testId: 'vault-item-category-identity', labelKey: 'vaultForm.category.identity', Icon: User },
  { id: 'secure_note', testId: 'vault-item-category-secure-note', labelKey: 'vaultForm.category.secureNote', Icon: FileText },
] as const;

export function VaultFormCategoryTabs({ category, onCategoryChange }: VaultFormCategoryTabsProps) {
  const { t } = useLanguage();
  return (
    <div className="px-2.5 sm:px-6 py-2 sm:py-3 border-b border-outline-variant/10 bg-surface-container/95 shrink-0">
      <div data-testid="vault-item-category-tabs" className="grid grid-cols-5 gap-1 sm:gap-2 w-full">
        {categoryTabs.map(({ id, testId, labelKey, Icon }) => (
          <button
            key={id}
            data-testid={testId}
            type="button"
            onClick={() => onCategoryChange(id)}
            className={`py-1.5 sm:py-2 px-0.5 sm:px-1.5 rounded-xl flex flex-col items-center justify-center gap-1 border transition-all text-center cursor-pointer min-w-0 ${
              category === id
                ? 'bg-brand-primary/10 border-brand-primary/30 text-brand-primary text-xs font-bold'
                : 'bg-transparent border-transparent text-on-surface-variant/70 hover:text-on-surface hover:bg-surface-high/40 text-xs'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="text-[9px] sm:text-[10px] font-sans leading-tight truncate max-w-full">{t(labelKey)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
