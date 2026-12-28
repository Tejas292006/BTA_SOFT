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
  <div className="px-2.5 py-1.5 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
    <div className="flex items-center gap-1.5 min-w-0">
      {icon && (
        <span className="w-5 h-5 rounded-md bg-slate-100 text-brand-700 inline-flex items-center justify-center shrink-0">
          <span className="material-symbols-rounded text-[14px]" aria-hidden="true">
            {icon}
          </span>
        </span>
      )}
      <div className="min-w-0">
        <h2 className="font-display text-xs font-semibold text-slate-900 truncate leading-tight">{title}</h2>
        {subtitle && <p className="text-[10px] text-slate-500 truncate leading-tight">{subtitle}</p>}
      </div>
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);
