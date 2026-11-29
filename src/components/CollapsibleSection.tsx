import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface CollapsibleSectionProps {
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: React.ReactNode;
  open?: boolean;
  lockedOpen?: boolean;
  onToggle?: () => void;
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

export const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  subtitle,
  badge,
  icon,
  open: controlledOpen,
  lockedOpen = false,
  onToggle,
  className = '',
  headerClassName = '',
  bodyClassName = 'p-4 border-t border-slate-200 dark:border-slate-800',
  children,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = lockedOpen ? true : controlledOpen !== undefined ? controlledOpen : internalOpen;

  const handleToggle = () => {
    if (lockedOpen) return;
    if (onToggle) {
      onToggle();
    } else {
      setInternalOpen((prev) => !prev);
    }
  };

  const headerContent = (
    <>
      <div className="flex items-center gap-3 min-w-0">
        {icon && (
          <span className="shrink-0 w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            {title}
          </div>
          {subtitle && (
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {subtitle}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2.5 shrink-0">
        {badge && (
          <span className="text-xs font-semibold font-mono-num text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {badge}
          </span>
        )}
        {!lockedOpen && (
          <ChevronDown
            size={18}
            className={`text-slate-500 dark:text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        )}
      </div>
    </>
  );

  return (
    <section
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] overflow-hidden ${className}`}
    >
      {lockedOpen ? (
        <div
          className={`w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left ${headerClassName}`}
        >
          {headerContent}
        </div>
      ) : (
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={isOpen}
          className={`w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer ${headerClassName}`}
        >
          {headerContent}
        </button>
      )}
      {isOpen && <div className={bodyClassName}>{children}</div>}
    </section>
  );
};
