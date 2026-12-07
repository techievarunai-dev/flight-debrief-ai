import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  FileEdit,
  Info,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { SAFETY_DISCLAIMER } from '../data/seedData';
import { ToastMessage } from '../context/AppContext';
import { DebriefStatus, LearningCategory } from '../types';

export const StatusBadge: React.FC<{ status: DebriefStatus }> = ({ status }) => {
  const styles: Record<
    DebriefStatus,
    { bg: string; label: string; icon: React.ReactNode }
  > = {
    DRAFT: {
      bg: 'bg-slate-100 text-slate-700 border-slate-300',
      label: 'Draft',
      icon: <FileEdit className="w-3.5 h-3.5" />,
    },
    PENDING_REVIEW: {
      bg: 'bg-amber-50 text-amber-800 border-amber-300',
      label: 'Pending Review',
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    RETURNED_FOR_CHANGES: {
      bg: 'bg-rose-50 text-rose-800 border-rose-300',
      label: 'Returned for Changes',
      icon: <RotateCcw className="w-3.5 h-3.5" />,
    },
    APPROVED: {
      bg: 'bg-emerald-50 text-emerald-800 border-emerald-300',
      label: 'Instructor Approved',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    },
  };

  const cfg = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${cfg.bg}`}
    >
      {cfg.icon}
      {cfg.label}
    </span>
  );
};

export const OriginBadge: React.FC<{
  source: 'STUDENT' | 'INSTRUCTOR' | 'SYSTEM' | 'AI';
  turnNumber?: number;
}> = ({ source, turnNumber }) => {
  if (source === 'STUDENT') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-sky-50 text-sky-800 border border-sky-200">
        <User className="w-3 h-3" />
        Student Observation{turnNumber ? ` · Turn #${turnNumber}` : ''}
      </span>
    );
  }
  if (source === 'INSTRUCTOR') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
        <UserCheck className="w-3 h-3" />
        Instructor-Provided
      </span>
    );
  }
  if (source === 'AI') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-indigo-50 text-indigo-800 border border-indigo-200">
        <Sparkles className="w-3 h-3" />
        AI-Generated Educational Suggestion
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
      <Cpu className="w-3 h-3" />
      System Suggestion (Rule-Based)
    </span>
  );
};

export const CategoryBadge: React.FC<{ category: LearningCategory }> = ({ category }) => {
  const palette: Record<LearningCategory, string> = {
    'Air Navigation': 'bg-sky-50 text-sky-800 border-sky-200',
    Meteorology: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    'Air Regulations': 'bg-indigo-50 text-indigo-800 border-indigo-200',
    'Flight Procedures': 'bg-slate-100 text-slate-800 border-slate-300',
    'Aircraft Handling': 'bg-blue-50 text-blue-900 border-blue-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${palette[category]}`}
    >
      {category}
    </span>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`bg-white border border-slate-200/90 rounded-xl shadow-xs ${className}`}
  >
    {children}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'navy' | 'sky' | 'amber' | 'emerald' | 'rose';
  onClick?: () => void;
}> = ({ label, value, subtitle, icon, accent = 'navy', onClick }) => {
  const accentStyles = {
    navy: 'bg-slate-900 text-sky-400',
    sky: 'bg-sky-50 text-sky-700 border border-sky-200',
    amber: 'bg-amber-50 text-amber-700 border border-amber-200',
    emerald: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    rose: 'bg-rose-50 text-rose-700 border border-rose-200',
  };

  const interactive = onClick
    ? 'cursor-pointer hover:border-sky-300 hover:shadow-sm transition-all text-left w-full'
    : '';

  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs ${interactive}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">{subtitle}</p>
          )}
        </div>
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${accentStyles[accent]}`}
        >
          {icon}
        </div>
      </div>
    </Wrapper>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 sm:p-10 text-center">
    <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
      {icon}
    </div>
    <h3 className="text-base font-semibold text-slate-900">{title}</h3>
    <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
);

export const SafetyBanner: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div
    className={`rounded-xl border border-slate-200 bg-slate-100/80 text-slate-700 ${
      compact ? 'px-3.5 py-2.5 text-xs' : 'p-4 text-xs sm:text-sm'
    }`}
  >
    <div className="flex items-start gap-2.5">
      <ShieldAlert className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
      <p className="leading-relaxed">
        <span className="font-semibold text-slate-900">Educational Scope Notice: </span>
        {SAFETY_DISCLAIMER}
      </p>
    </div>
  </div>
);

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel,
  tone = 'primary',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-6">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              tone === 'danger'
                ? 'bg-rose-50 text-rose-600'
                : 'bg-sky-50 text-sky-700'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 id="confirm-modal-title" className="text-base font-semibold text-slate-900">
              {title}
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              {description}
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg cursor-pointer ${
              tone === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-aviation-900 hover:bg-aviation-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] no-print"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : t.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          );

        return (
          <div
            key={t.id}
            className="bg-white border border-slate-200 shadow-lg rounded-xl p-3.5 flex items-start gap-2.5"
          >
            {icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900">{t.title}</p>
              {t.description && (
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {t.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDisplayDateTime(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
