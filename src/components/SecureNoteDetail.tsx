import { useLanguage } from '../i18n/LanguageContext';
import type { VaultItem } from '../types';

interface SecureNoteDetailProps {
  item: VaultItem;
  copiedField: string | null;
  onCopyText: (text: string, field: string) => void;
}

export default function SecureNoteDetail({ item, copiedField, onCopyText }: SecureNoteDetailProps) {
  const { t } = useLanguage();

  if (item.category !== 'secure_note') return null;

  return (
    <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-3.5">
      <div className="flex justify-between items-center border-b border-outline-variant/15 pb-2.5">
        <label className="block text-[10px] font-bold tracking-widest text-brand-secondary uppercase">
          {t('secureNoteDetail.title')}
        </label>
        <button
          onClick={() => onCopyText(item.notes || '', 'secure_notes_copy')}
          className="text-xs font-bold px-3 py-1 rounded-lg bg-brand-primary/15 border border-brand-primary/25 text-brand-primary hover:bg-brand-primary hover:text-brand-on-primary transition-all flex items-center gap-1 cursor-pointer focus:outline-none"
        >
          {copiedField === 'secure_notes_copy' ? t('secureNoteDetail.copied') : t('secureNoteDetail.copy')}
        </button>
      </div>
      <p
        data-testid="secure-note-content"
        className="text-sm text-on-surface leading-relaxed whitespace-pre-wrap break-words select-text cursor-text font-mono max-h-96 overflow-y-auto bg-surface-lowest/90 p-4 rounded-xl border border-outline-variant/15"
      >
        {item.notes || t('secureNoteDetail.empty')}
      </p>
    </div>
  );
}
