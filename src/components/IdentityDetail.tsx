import { Check, Copy } from 'lucide-react';

import { useLanguage } from '../i18n/LanguageContext';
import type { TranslationKey } from '../i18n/translations';
import type { VaultItem } from '../types';

interface IdentityDetailProps {
  item: VaultItem;
  copiedField: string | null;
  onCopyText: (text: string, field: string) => void;
}

function getGenderLabelKey(gender?: string): TranslationKey {
  if (gender === 'Male') return 'identityDetail.genderMale';
  if (gender === 'Female') return 'identityDetail.genderFemale';
  return 'identityDetail.unspecified';
}

export default function IdentityDetail({ item, copiedField, onCopyText }: IdentityDetailProps) {
  const { t } = useLanguage();

  if (item.category !== 'identity') return null;

  return (
    <div className="space-y-3.5">
      <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
        <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
          {t('identityDetail.fullName')}
        </label>
        <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
          <span className="font-bold text-sm sm:text-base text-on-surface uppercase tracking-wide select-all">{item.idFullName || t('identityDetail.notEntered')}</span>
          <button
            onClick={() => onCopyText(item.idFullName || '', 'idFullName')}
            className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10 transition-all focus:outline-none cursor-pointer shrink-0"
            title={t('identityDetail.copy')}
          >
            {copiedField === 'idFullName' ? (
              <Check className="w-4 h-4 text-brand-tertiary" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
        <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
          {t('identityDetail.documentNumber')}
        </label>
        <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
          <span className="font-mono text-base font-extrabold text-brand-primary tracking-[0.18em]">{item.username}</span>
          <button
            onClick={() => onCopyText(item.username, 'idNumber')}
            className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10 transition-all focus:outline-none cursor-pointer shrink-0"
            title={t('identityDetail.copy')}
          >
            {copiedField === 'idNumber' ? (
              <Check className="w-4 h-4 text-brand-tertiary" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="surface-panel surface-panel-highlight p-4 rounded-2xl space-y-1.5">
          <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
            {t('identityDetail.birthDate')}
          </label>
          <span className="block font-mono text-sm text-on-surface font-semibold bg-surface-lowest/80 border border-outline-variant/15 rounded-xl px-3 py-2">{item.idBirthDate || t('identityDetail.unspecified')}</span>
        </div>

        <div className="surface-panel surface-panel-highlight p-4 rounded-2xl space-y-1.5">
          <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
            {t('identityDetail.expiryDate')}
          </label>
          <span className="block font-mono text-sm text-on-surface font-semibold bg-surface-lowest/80 border border-outline-variant/15 rounded-xl px-3 py-2">{item.idExpiryDate || t('identityDetail.noExpiry')}</span>
        </div>

        <div className="surface-panel surface-panel-highlight p-4 rounded-2xl space-y-1.5">
          <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
            {t('identityDetail.gender')}
          </label>
          <span className="block text-sm text-brand-secondary font-bold uppercase bg-surface-lowest/80 border border-outline-variant/15 rounded-xl px-3 py-2">{t(getGenderLabelKey(item.idGender))}</span>
        </div>
      </div>
    </div>
  );
}
