import { ArrowUpRight, ShieldCheck } from 'lucide-react';

import { useLanguage } from '../i18n/LanguageContext';
import type { TranslationKey } from '../i18n/translations';
import { formatPercent } from '../lib/formatters';
import { AUDIT_CRITICAL_THRESHOLD, AUDIT_EXCELLENT_THRESHOLD } from '../lib/security';
import type { AuditReport } from '../types';

interface DashboardSecurityScoreCardProps {
  auditReport: AuditReport;
  activeItemCount: number;
  onOpenAudit?: () => void;
}

function getScoreTone(score: number): string {
  if (score >= AUDIT_EXCELLENT_THRESHOLD) return 'text-brand-tertiary';
  if (score >= AUDIT_CRITICAL_THRESHOLD) return 'text-brand-secondary';
  return 'text-brand-error';
}

function getScoreTitleKey(score: number): TranslationKey {
  if (score >= AUDIT_EXCELLENT_THRESHOLD) return 'dashboard.score.secureTitle';
  if (score >= AUDIT_CRITICAL_THRESHOLD) return 'dashboard.score.mediumTitle';
  return 'dashboard.score.criticalTitle';
}

function getScoreDescriptionKey(score: number): TranslationKey {
  return score >= AUDIT_EXCELLENT_THRESHOLD ? 'dashboard.score.secureDescription' : 'dashboard.score.riskyDescription';
}

export default function DashboardSecurityScoreCard({
  auditReport,
  activeItemCount,
  onOpenAudit,
}: DashboardSecurityScoreCardProps) {
  const { language, t } = useLanguage();

  const metricsContent = (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3.5 border-t border-outline-variant/15 text-center">
      <div className="rounded-xl bg-surface-low/80 border border-outline-variant/15 px-2 py-2.5 space-y-0.5">
        <p className="text-[10px] text-on-surface-variant truncate">{t('dashboard.score.savedItems')}</p>
        <p className="text-sm font-extrabold text-on-surface font-mono tabular-nums">{activeItemCount}</p>
      </div>
      <div className="rounded-xl bg-surface-low/80 border border-outline-variant/15 px-2 py-2.5 space-y-0.5">
        <p className="text-[10px] text-on-surface-variant truncate">{t('dashboard.score.weakPasswords')}</p>
        <p className={`text-sm font-extrabold font-mono tabular-nums ${auditReport.weakCount > 0 ? 'text-brand-error' : 'text-brand-tertiary'}`}>
          {auditReport.weakCount}
        </p>
      </div>
      <div className="rounded-xl bg-surface-low/80 border border-outline-variant/15 px-2 py-2.5 space-y-0.5 font-mono">
        <p className="text-[10px] text-on-surface-variant font-sans truncate">{t('dashboard.score.reusedPasswords')}</p>
        <p className={`text-sm font-extrabold tabular-nums ${auditReport.reusedCount > 0 ? 'text-brand-secondary' : 'text-brand-tertiary'}`}>
          {auditReport.reusedCount}
        </p>
      </div>
      <div className="rounded-xl bg-surface-low/80 border border-outline-variant/15 px-2 py-2.5 space-y-0.5 font-mono">
        <p className="text-[10px] text-on-surface-variant font-sans truncate">{t('dashboard.score.oldPasswords')}</p>
        <p className={`text-sm font-extrabold tabular-nums ${(auditReport.oldPasswordCount ?? 0) > 0 ? 'text-brand-secondary' : 'text-brand-tertiary'}`}>
          {auditReport.oldPasswordCount ?? 0}
        </p>
      </div>
      <div className="rounded-xl bg-surface-low/80 border border-outline-variant/15 px-2 py-2.5 space-y-0.5 font-mono col-span-2 sm:col-span-1">
        <p className="text-[10px] text-on-surface-variant font-sans truncate">{t('dashboard.score.missingTotp')}</p>
        <p className={`text-sm font-extrabold tabular-nums ${(auditReport.missingTotpCount ?? 0) > 0 ? 'text-brand-secondary' : 'text-brand-tertiary'}`}>
          {auditReport.missingTotpCount ?? 0}
        </p>
      </div>
    </div>
  );

  return (
    <div className="md:col-span-7 surface-panel surface-panel-highlight rounded-2xl p-5 flex flex-col justify-between gap-4 relative overflow-hidden group hover:border-brand-primary/30 transition-all">
      <div className="pointer-events-none absolute -top-20 -left-20 w-52 h-52 rounded-full bg-brand-primary/8 blur-3xl" />

      <div className="flex items-center justify-between gap-2 relative">
        <span className="text-[11px] font-bold tracking-wider text-brand-tertiary uppercase flex items-center gap-1.5 bg-brand-tertiary/10 border border-brand-tertiary/20 px-2.5 py-1 rounded-lg w-fit">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{t('dashboard.score.label')}</span>
        </span>
        {onOpenAudit ? (
          <button
            type="button"
            data-testid="dashboard-score-audit-link"
            onClick={onOpenAudit}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-on-surface-variant hover:text-brand-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40 rounded px-1.5 py-0.5"
          >
            <span>{t('nav.audit')}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="text-[11px] text-on-surface-variant font-mono">{t('dashboard.score.crypto')}</span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5 my-1 relative">
        <div className="relative w-44 h-28 shrink-0 flex items-end justify-center">
          <div className="absolute inset-x-4 bottom-2 h-16 rounded-full bg-brand-primary/14 blur-2xl pointer-events-none" />
          <svg className="w-full h-full relative overflow-visible" viewBox="0 0 180 104" aria-hidden="true">
            <defs>
              <linearGradient id="kaldera-score-arc-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--brand-primary)" />
                <stop offset="50%" stopColor="var(--brand-secondary)" />
                <stop offset="100%" stopColor="var(--brand-tertiary)" />
              </linearGradient>
            </defs>
            <path
              d="M 18 92 A 72 72 0 0 1 162 92"
              fill="none"
              strokeWidth="12"
              strokeLinecap="round"
              className="text-surface-high stroke-current"
            />
            <path
              d="M 18 92 A 72 72 0 0 1 162 92"
              fill="none"
              stroke={auditReport.score >= AUDIT_CRITICAL_THRESHOLD ? 'url(#kaldera-score-arc-grad)' : 'var(--brand-error)'}
              strokeWidth="12"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={`${Math.max(0, Math.min(100, auditReport.score))} 100`}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute bottom-2 inset-x-0 flex flex-col items-center justify-end font-display">
            <span className={`text-3xl font-extrabold font-mono tabular-nums leading-none ${getScoreTone(auditReport.score)}`}>
              {formatPercent(auditReport.score, language)}
            </span>
            <span className="text-[10px] text-on-surface-variant font-semibold tracking-widest uppercase mt-1">
              {t('dashboard.score.power')}
            </span>
          </div>
        </div>

        <div className="space-y-1.5 text-center sm:text-left min-w-0">
          <h3 className="font-display font-extrabold text-lg text-on-surface tracking-tight">{t(getScoreTitleKey(auditReport.score))}</h3>
          <p className="text-on-surface-variant text-xs leading-relaxed">{t(getScoreDescriptionKey(auditReport.score))}</p>
        </div>
      </div>

      {onOpenAudit ? (
        <button
          type="button"
          data-testid="dashboard-score-metrics-button"
          onClick={onOpenAudit}
          className="w-full text-left rounded-xl hover:brightness-110 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
          title={t('nav.audit')}
        >
          {metricsContent}
        </button>
      ) : (
        metricsContent
      )}
    </div>
  );
}
