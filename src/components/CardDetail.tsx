import { Check, Copy, Eye, EyeOff } from 'lucide-react';

import { useLanguage } from '../i18n/LanguageContext';
import type { VaultItem } from '../types';
import { RealisticCreditCard } from './cards/RealisticCreditCard';

import { useSensitiveRevealContext } from '../context/SensitiveRevealContext';

interface CardDetailProps {
  item: VaultItem;
  copiedField: string | null;
  isCardNumberRevealed?: boolean;
  isCvvRevealed?: boolean;
  isPinRevealed?: boolean;
  onToggleReveal?: (field: 'cardNumber' | 'cardCvv' | 'cardPin') => void;
  onCopyText: (text: string, field: string) => void;
}

function formatCardNumber(cardNumber?: string): string {
  return (cardNumber || '').replace(/(\d{4})/g, '$1 ').trim();
}

function maskCardNumber(cardNumber?: string): string {
  return '•••• •••• •••• ' + (cardNumber || '').slice(-4);
}

export default function CardDetail({
  item,
  copiedField,
  isCardNumberRevealed: propIsCardNumberRevealed,
  isCvvRevealed: propIsCvvRevealed,
  isPinRevealed: propIsPinRevealed,
  onToggleReveal: propOnToggleReveal,
  onCopyText,
}: CardDetailProps) {
  const { t } = useLanguage();
  const revealCtx = useSensitiveRevealContext();
  const isCardNumberRevealed = propIsCardNumberRevealed ?? revealCtx.revealed.cardNumber;
  const isCvvRevealed = propIsCvvRevealed ?? revealCtx.revealed.cardCvv;
  const isPinRevealed = propIsPinRevealed ?? revealCtx.revealed.cardPin;
  const onToggleReveal = propOnToggleReveal ?? ((field) => revealCtx.toggleReveal(field));

  if (item.category !== 'card') return null;

  return (
    <div className="space-y-4">
      {/* 3D Realistic Credit Card Preview */}
      <div className="flex justify-center pb-2">
        <RealisticCreditCard
          item={item}
          isRevealed={isCardNumberRevealed}
          isCvvRevealed={isCvvRevealed}
          isPinRevealed={isPinRevealed}
          onToggleReveal={onToggleReveal}
          onCopy={onCopyText}
        />
      </div>

      <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
        <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
          {t('cardDetail.cardholder')}
        </label>
        <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
          <span data-testid="card-cardholder-value" className="font-bold text-sm sm:text-base text-on-surface uppercase tracking-wide">{item.cardholderName || t('cardDetail.unspecified')}</span>
          <button
            data-testid="card-cardholder-copy-button"
            onClick={() => onCopyText(item.cardholderName || '', 'cardholderName')}
            className={`p-2 rounded-lg cursor-pointer shrink-0 transition-all border focus:outline-none ${
              copiedField === 'cardholderName'
                ? 'border-brand-tertiary/40 bg-brand-tertiary/15 text-brand-tertiary'
                : 'border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10'
            }`}
            title={t('cardDetail.copy')}
          >
            {copiedField === 'cardholderName' ? (
              <Check className="w-4 h-4 text-brand-tertiary" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
        <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
          {t('cardDetail.cardNumber')}
        </label>
        <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
          <span data-testid="card-number-value" className="font-mono text-sm sm:text-base tracking-widest text-on-surface select-all font-semibold">
            {isCardNumberRevealed ? formatCardNumber(item.cardNumber) : maskCardNumber(item.cardNumber)}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              data-testid="card-number-reveal-button"
              onClick={() => onToggleReveal('cardNumber')}
              className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10 transition-all focus:outline-none cursor-pointer"
              title={isCardNumberRevealed ? t('cardDetail.hide') : t('cardDetail.show')}
            >
              {isCardNumberRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button
              data-testid="card-number-copy-button"
              onClick={() => onCopyText(item.cardNumber || '', 'cardNumber')}
              className={`p-2 rounded-lg cursor-pointer transition-all border focus:outline-none ${
                copiedField === 'cardNumber'
                  ? 'border-brand-tertiary/40 bg-brand-tertiary/15 text-brand-tertiary'
                  : 'border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10'
              }`}
              title={t('cardDetail.copy')}
            >
              {copiedField === 'cardNumber' ? (
                <Check className="w-4 h-4 text-brand-tertiary" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="surface-panel surface-panel-highlight p-4 rounded-2xl space-y-2">
          <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
            {t('cardDetail.expiry')}
          </label>
          <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3 py-2">
            <span data-testid="card-expiry-value" className="font-mono font-bold text-sm text-on-surface">{item.cardExpiry || t('cardDetail.expiryFallback')}</span>
            <button
              data-testid="card-expiry-copy-button"
              onClick={() => onCopyText(item.cardExpiry || '', 'cardExpiry')}
              className="p-1.5 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 transition-all cursor-pointer"
              title={t('cardDetail.copy')}
            >
              {copiedField === 'cardExpiry' ? '✓' : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="surface-panel surface-panel-highlight p-4 rounded-2xl space-y-2">
          <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
            {t('cardDetail.cvv')}
          </label>
          <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3 py-2">
            <span data-testid="card-cvv-value" className="font-mono font-bold text-sm text-on-surface">{isCvvRevealed ? item.cardCvv || '***' : '***'}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button data-testid="card-cvv-reveal-button" onClick={() => onToggleReveal('cardCvv')} className="p-1.5 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary transition-all cursor-pointer" title={isCvvRevealed ? t('cardDetail.hide') : t('cardDetail.show')}>
                {isCvvRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
              <button data-testid="card-cvv-copy-button" onClick={() => onCopyText(item.cardCvv || '', 'cardCvv')} className="p-1.5 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary transition-all cursor-pointer" title={t('cardDetail.copy')}>
                {copiedField === 'cardCvv' ? '✓' : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        <div className="surface-panel surface-panel-highlight p-4 rounded-2xl space-y-2">
          <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
            {t('cardDetail.pin')}
          </label>
          <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3 py-2">
            <span data-testid="card-pin-value" className="font-mono font-bold text-sm text-on-surface">{isPinRevealed ? item.cardPin || '****' : '****'}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button data-testid="card-pin-reveal-button" onClick={() => onToggleReveal('cardPin')} className="p-1.5 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary transition-all cursor-pointer" title={isPinRevealed ? t('cardDetail.hide') : t('cardDetail.show')}>
                {isPinRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
              <button data-testid="card-pin-copy-button" onClick={() => onCopyText(item.cardPin || '', 'cardPin')} className="p-1.5 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary transition-all cursor-pointer" title={t('cardDetail.copy')}>
                {copiedField === 'cardPin' ? '✓' : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
