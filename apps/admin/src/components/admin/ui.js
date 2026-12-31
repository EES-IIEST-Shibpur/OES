'use client';

import Link from 'next/link';
import { ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import { ReferenceBadge } from './ReferenceBadge';
import { getExamPhase, humanize, questionTypeLabel } from '@/lib/format';
import styles from './ui.module.css';

export function Page({ narrow = false, children }) {
  return <div className={`${styles.page} ${narrow ? styles.narrow : ''}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, referenceNo, badge, backHref, backLabel, actions }) {
  return (
    <header className={styles.header}>
      {backHref && (
        <Link href={backHref} className={styles.back}>
          <ArrowLeft size={15} aria-hidden="true" /> {backLabel}
        </Link>
      )}
      <div className={styles.headerRow}>
        <div className={styles.headerText}>
          <div className={styles.titleRow}>
            <h1>{title}</h1>
            {badge}
            {referenceNo && <ReferenceBadge value={referenceNo} />}
          </div>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </header>
  );
}

/** `floating` keeps the message on screen however far the page is scrolled */
export function Alert({ type = 'error', floating = false, children }) {
  if (!children) return null;
  const Icon = type === 'success' ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`alert alert-${type} ${floating ? styles.floating : ''}`}
    >
      <Icon size={18} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}

export function TypeBadge({ type }) {
  return <Badge>{questionTypeLabel(type)}</Badge>;
}

const DIFFICULTY_TONES = { EASY: 'green', MEDIUM: 'amber', HARD: 'red' };

export function DifficultyBadge({ difficulty }) {
  return <Badge tone={DIFFICULTY_TONES[difficulty]}>{humanize(difficulty)}</Badge>;
}

const PHASE_TONES = { DRAFT: 'amber', UPCOMING: 'blue', LIVE: 'green', ENDED: 'neutral' };

export function ExamStatusBadge({ exam }) {
  const phase = getExamPhase(exam);
  return (
    <Badge tone={PHASE_TONES[phase]}>
      {phase === 'LIVE' && <span className={styles.liveDot} aria-hidden="true" />}
      {humanize(phase)}
    </Badge>
  );
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div className={styles.loading} role="status">
      <span className={styles.spinner} aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className={styles.empty}>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

/** stats: [{ label, value, tone? }] */
export function StatGrid({ stats }) {
  return (
    <dl className={styles.stats}>
      {stats.map((stat) => (
        <div key={stat.label} className={styles.stat}>
          <dt>{stat.label}</dt>
          <dd className={stat.tone && stat.value ? styles[`text-${stat.tone}`] : ''}>{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** tabs: [{ key, label, count? }] */
export function FilterTabs({ tabs, value, onChange, label = 'Filter' }) {
  return (
    <div className={styles.tabs} role="group" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          aria-pressed={value === tab.key}
          className={value === tab.key ? styles.tabActive : ''}
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
          {tab.count !== undefined && <span>{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}
