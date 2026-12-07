import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export const Card: React.FC<CardProps> = ({ children, className = '' }) => (
  <section
    className={`bg-white border border-slate-200/90 rounded-xl shadow-card ${className}`}
  >
    {children}
  </section>
);

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  icon?: string;
  action?: React.ReactNode;
}

export const CardHeader: React.FC<CardHeaderProps> = ({ title, subtitle, icon, action }) => (
  <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
    <div className="flex items-center gap-2.5 min-w-0">
      {icon && (
        <span className="w-8 h-8 rounded-lg bg-slate-100 text-brand-700 inline-flex items-center justify-center shrink-0">
          <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
            {icon}
          </span>
        </span>
      )}
      <div className="min-w-0">
        <h2 className="font-display text-sm font-semibold text-slate-900 truncate">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
      </div>
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);
