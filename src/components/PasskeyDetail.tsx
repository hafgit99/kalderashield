import { Check, Copy, Eye, EyeOff } from 'lucide-react';

import { useLanguage } from '../i18n/LanguageContext';
import type { VaultItem } from '../types';

import { useSensitiveRevealContext } from '../context/SensitiveRevealContext';

const HIDDEN_SECRET = '••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••';

interface PasskeyDetailProps {
  item: VaultItem;
  copiedField: string | null;
  isPrivateExponentRevealed?: boolean;
  onToggleReveal?: () => void;
  onCopyText: (text: string, field: string) => void;
}

export default function PasskeyDetail({
  item,
  copiedField,
  isPrivateExponentRevealed: propIsPrivateExponentRevealed,
  onToggleReveal: propOnToggleReveal,
  onCopyText,
}: PasskeyDetailProps) {
  const { t } = useLanguage();
  const revealCtx = useSensitiveRevealContext();
  const isPrivateExponentRevealed = propIsPrivateExponentRevealed ?? revealCtx.revealed.passkeyPrivateExponent;
  const onToggleReveal = propOnToggleReveal ?? (() => revealCtx.toggleReveal('passkeyPrivateExponent'));

  if (item.category !== 'passkey') return null;

  const isWebAuthnPasskey = Boolean(item.passkeyCredentialId && item.passkeyRpId);

  if (isWebAuthnPasskey) {
    const attachmentLabel = item.passkeyAttachment === 'platform'
      ? t('passkey.list.attachmentPlatform')
      : item.passkeyAttachment === 'cross-platform'
        ? t('passkey.list.attachmentCrossPlatform')
        : '-';
    const userDisplay = item.passkeyUserName || item.username || t('passkeyDetail.emptyPublicId');

    return (
      <div className="space-y-3.5" data-testid="webauthn-passkey-detail">
        <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
          <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
            {t('passkey.list.rpId')}
          </label>
          <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
            <div className="min-w-0">
              <div data-testid="passkey-rp-name-value" className="font-bold text-sm sm:text-base text-on-surface break-all">
                {item.passkeyRpName || item.title || item.passkeyRpId}
              </div>
              <div data-testid="passkey-rp-id-value" className="font-mono text-xs text-on-surface-variant break-all mt-0.5">
                {item.passkeyRpId}
              </div>
            </div>
            <span data-testid="passkey-algorithm-value" className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-brand-primary/15 text-brand-primary border border-brand-primary/25 shrink-0">
              {item.passkeyAlgorithm || 'ES256'}
            </span>
          </div>
        </div>

        <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
          <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
            {t('passkey.list.userName')}
          </label>
          <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
            <span data-testid="passkey-username-value" className="font-mono text-sm text-on-surface break-all">{userDisplay}</span>
            <button
              type="button"
              onClick={() => onCopyText(item.passkeyUserName || item.username || '', 'passkeyPublicId')}
              className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10 transition-all focus:outline-none cursor-pointer shrink-0"
              title={t('passkeyDetail.copy')}
            >
              {copiedField === 'passkeyPublicId' ? (
                <Check className="w-4 h-4 text-brand-tertiary" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
          <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
            Credential ID
          </label>
          <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
            <span data-testid="passkey-credential-id-value" className="font-mono text-xs text-on-surface break-all">
              {item.passkeyCredentialId}
            </span>
            <button
              type="button"
              onClick={() => onCopyText(item.passkeyCredentialId || '', 'passkeyCredentialId')}
              className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10 transition-all focus:outline-none cursor-pointer shrink-0"
              title={t('passkeyDetail.copy')}
            >
              {copiedField === 'passkeyCredentialId' ? (
                <Check className="w-4 h-4 text-brand-tertiary" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="bg-surface-lowest/80 border border-outline-variant/15 rounded-xl p-3">
            <span className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase mb-1">
              {t('passkey.list.signCount')}
            </span>
            <span data-testid="passkey-sign-count-value" className="font-mono font-bold text-on-surface">
              {item.passkeySignCount ?? 0}
            </span>
          </div>
          <div className="bg-surface-lowest/80 border border-outline-variant/15 rounded-xl p-3">
            <span className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase mb-1">
              {t('passkey.list.attachment')}
            </span>
            <span data-testid="passkey-attachment-value" className="font-semibold text-on-surface">
              {attachmentLabel}
            </span>
          </div>
          <div className="bg-surface-lowest/80 border border-outline-variant/15 rounded-xl p-3">
            <span className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase mb-1">
              {t('passkey.list.transports')}
            </span>
            <span className="font-mono text-on-surface">
              {item.passkeyTransports && item.passkeyTransports.length > 0 ? item.passkeyTransports.join(', ') : '-'}
            </span>
          </div>
          <div className="bg-surface-lowest/80 border border-outline-variant/15 rounded-xl p-3">
            <span className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase mb-1">
              {t('passkey.list.lastUsed')}
            </span>
            <span className="text-on-surface">
              {item.passkeyLastUsedAt ? new Date(item.passkeyLastUsedAt).toLocaleDateString() : '-'}
            </span>
          </div>
        </div>

        {item.passkeyPublicKey && (
          <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
            <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
              Public Key (SPKI)
            </label>
            <div className="flex items-start justify-between gap-2.5">
              <span data-testid="passkey-public-key-value" className="font-mono text-xs text-on-surface-variant select-all break-all leading-relaxed bg-surface-lowest/90 p-3 rounded-xl border border-outline-variant/15 flex-1 max-h-24 overflow-y-auto">
                {isPrivateExponentRevealed ? item.passkeyPublicKey : HIDDEN_SECRET}
              </span>
              <div className="flex flex-col gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onToggleReveal}
                  className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 transition-all focus:outline-none cursor-pointer"
                  title={isPrivateExponentRevealed ? t('passkeyDetail.hide') : t('passkeyDetail.show')}
                >
                  {isPrivateExponentRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => onCopyText(item.passkeyPublicKey || '', 'passkeyPublicKey')}
                  className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 transition-all focus:outline-none cursor-pointer"
                  title={t('passkeyDetail.copy')}
                >
                  {copiedField === 'passkeyPublicKey' ? (
                    <Check className="w-4 h-4 text-brand-tertiary" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
        <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
          {t('passkeyDetail.service')}
        </label>
        <div className="flex items-center justify-between bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
          <span data-testid="passkey-service-value" className="font-bold text-sm sm:text-base text-on-surface">{item.passkeyService || t('passkeyDetail.defaultService')}</span>
        </div>
      </div>

      <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
        <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
          {t('passkeyDetail.publicId')}
        </label>
        <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
          <span data-testid="passkey-username-value" className="font-mono text-sm text-on-surface break-all">{item.username || t('passkeyDetail.emptyPublicId')}</span>
          <button
            onClick={() => onCopyText(item.username || '', 'passkeyPublicId')}
            className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10 transition-all focus:outline-none cursor-pointer shrink-0"
            title={t('passkeyDetail.copy')}
          >
            {copiedField === 'passkeyPublicId' ? (
              <Check className="w-4 h-4 text-brand-tertiary" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
        <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
          {t('passkeyDetail.privateExponent')}
        </label>
        <div className="flex items-start justify-between gap-2.5">
          <span data-testid="passkey-public-id-value" className="font-mono text-xs text-on-surface-variant select-all break-all leading-relaxed whitespace-pre bg-surface-lowest/90 p-3.5 rounded-xl border border-outline-variant/15 flex-1 h-24 overflow-y-auto">
            {isPrivateExponentRevealed ? item.passkeyPrivateExponent || t('passkeyDetail.emptyPrivateExponent') : HIDDEN_SECRET}
          </span>
          <div className="flex flex-col gap-1.5 shrink-0">
            <button
              onClick={onToggleReveal}
              className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10 transition-all focus:outline-none cursor-pointer"
              title={isPrivateExponentRevealed ? t('passkeyDetail.hide') : t('passkeyDetail.show')}
            >
              {isPrivateExponentRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button
              onClick={() => onCopyText(item.passkeyPrivateExponent || '', 'passkeyPrivateExponent')}
              className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10 transition-all focus:outline-none cursor-pointer"
              title={t('passkeyDetail.copy')}
            >
              {copiedField === 'passkeyPrivateExponent' ? (
                <Check className="w-4 h-4 text-brand-tertiary" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
