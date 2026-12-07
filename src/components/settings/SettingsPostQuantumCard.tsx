/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ShieldCheck, Lock, Globe, FileCheck2, KeyRound } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export function SettingsPostQuantumCard() {
  const { t } = useLanguage();

  const layers = [
    {
      id: 'vault',
      icon: Lock,
      title: t('settings.pqc.layerVaultTitle'),
      desc: t('settings.pqc.layerVaultDesc'),
      status: t('settings.pqc.statusActive'),
      active: true,
    },
    {
      id: 'tls',
      icon: Globe,
      title: t('settings.pqc.layerTlsTitle'),
      desc: t('settings.pqc.layerTlsDesc'),
      status: t('settings.pqc.statusActive'),
      active: true,
    },
    {
      id: 'sig',
      icon: FileCheck2,
      title: t('settings.pqc.layerSigTitle'),
      desc: t('settings.pqc.layerSigDesc'),
      status: t('settings.pqc.statusActive'),
      active: true,
    },
    {
      id: 'passkey',
      icon: KeyRound,
      title: t('settings.pqc.layerPasskeyTitle'),
      desc: t('settings.pqc.layerPasskeyDesc'),
      status: t('settings.pqc.statusStandard'),
      active: false,
    },
  ] as const;

  return (
    <section
      id="post-quantum-security-card"
      data-testid="settings-pqc-card"
      className="glass-panel p-4 sm:p-6 rounded-2xl space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/15 pb-3">
        <div className="space-y-1">
          <h3 className="font-bold text-sm text-on-surface uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-primary shrink-0" />
            <span>{t('settings.pqc.title')}</span>
          </h3>
          <p className="text-xs text-on-surface-variant leading-relaxed max-w-2xl">
            {t('settings.pqc.description')}
          </p>
        </div>
        <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-brand-primary/10 text-brand-primary border border-brand-primary/25 shrink-0">
          {t('settings.pqc.badge')}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {layers.map((layer) => {
          const Icon = layer.icon;
          return (
            <div
              key={layer.id}
              data-testid={`pqc-layer-${layer.id}`}
              className="rounded-xl border border-outline-variant/15 bg-surface-low/80 p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      layer.active ? 'text-brand-primary' : 'text-brand-secondary'
                    }`}
                  />
                  <span className="text-xs font-bold text-on-surface truncate">
                    {layer.title}
                  </span>
                </div>
                <span
                  className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                    layer.active
                      ? 'bg-brand-primary/10 text-brand-primary border-brand-primary/25'
                      : 'bg-brand-secondary/10 text-brand-secondary border-brand-secondary/25'
                  }`}
                >
                  {layer.status}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {layer.desc}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
