"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

const BADGE_VARIANTS: Record<string, string> = {
  Critical: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  Severe: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  Flooded: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  Rejected: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  Unavailable: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  Maintenance: "bg-rose-500/15 text-rose-300 border-rose-500/30",

  High: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Low: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Limited: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Restricted: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  "Awaiting Approval": "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Warning: "bg-amber-500/15 text-amber-300 border-amber-500/30",

  Medium: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  Moderate: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  Active: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  Assessing: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  Analysing: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  Responding: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  Assigned: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  Dispatched: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  "In Transit": "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  Pending: "bg-slate-500/20 text-slate-300 border-slate-600/40",
  Reported: "bg-slate-500/20 text-slate-300 border-slate-600/40",
  Cancelled: "bg-slate-500/20 text-slate-400 border-slate-600/40",

  Optimal: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Adequate: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  Available: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Approved: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Delivered: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Resolved: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Contained: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  Passable: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Completed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
};

export function StatusBadge({
  value,
  variant,
}: {
  value: string;
  variant?: "low-sev" | "default";
}) {
  let cls = BADGE_VARIANTS[value] ?? "bg-slate-800 text-slate-300 border-slate-700";
  if (variant === "low-sev" && value === "Low") {
    cls = "bg-slate-500/15 text-slate-300 border-slate-500/30";
  }
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${cls}`}
    >
      {value}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: string;
  subtitle: string;
  badge?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-800/80 mb-6">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-100">
            {title}
          </h1>
          {badge && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium uppercase tracking-wider bg-cyan-500/10 text-cyan-300 border border-cyan-500/25">
              {badge}
            </span>
          )}
        </div>
        <p className="text-sm text-slate-400 mt-1">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl bg-[#0d1628]/90 border border-slate-800/90 shadow-lg shadow-black/20 ${className}`}
    >
      {children}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} rounded-2xl bg-[#0c1526] border border-slate-700/80 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">{title}</h2>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg h-full bg-[#0b1322] border-l border-slate-800 shadow-2xl flex flex-col">
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">{title}</h2>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm text-slate-300 leading-relaxed">{message}</p>
      <div className="flex justify-end gap-2.5 mt-5">
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-2 rounded-lg text-sm font-medium bg-slate-800 text-slate-200 hover:bg-slate-700"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`px-3.5 py-2 rounded-lg text-sm font-medium text-white ${
            danger ? "bg-rose-600 hover:bg-rose-500" : "bg-blue-600 hover:bg-blue-500"
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 rounded-xl border border-dashed border-slate-800 bg-slate-900/30">
      <div className="p-3 rounded-full bg-slate-800/80 text-slate-400 mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <p className="text-sm font-medium text-slate-200">{title}</p>
      <p className="text-xs text-slate-400 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: Array<{
    id: string;
    title: string;
    description?: string;
    variant: "success" | "error" | "info" | "warning";
  }>;
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]">
      {toasts.map((t) => {
        const iconMap = {
          success: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />,
          error: <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />,
          warning: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />,
          info: <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />,
        };
        const borderMap = {
          success: "border-emerald-500/40",
          error: "border-rose-500/40",
          warning: "border-amber-500/40",
          info: "border-cyan-500/40",
        };
        return (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 p-3.5 rounded-xl bg-[#0e172a]/95 border ${borderMap[t.variant]} shadow-xl backdrop-blur-md`}
          >
            {iconMap[t.variant]}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-100">{t.title}</p>
              {t.description && (
                <p className="text-xs text-slate-400 mt-0.5 break-words">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-slate-500 hover:text-slate-300"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
