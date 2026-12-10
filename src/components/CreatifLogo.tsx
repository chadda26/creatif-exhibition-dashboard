import React from 'react';

interface CreatifLogoProps {
  compact?: boolean;
  darkText?: boolean;
}

export const CreatifLogo: React.FC<CreatifLogoProps> = ({ compact = false, darkText = true }) => {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 shadow-sm shadow-indigo-500/25">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          className="h-6 w-6 text-white"
          aria-hidden="true"
        >
          <path
            d="M21.5 9.5A8 8 0 1 0 21.5 22.5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="21.5" cy="16" r="2.5" fill="currentColor" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div
            className={`font-display text-base font-bold tracking-tight ${
              darkText ? 'text-slate-900' : 'text-white'
            }`}
          >
            Creatif Technologies
          </div>
          <div
            className={`text-[11px] font-medium tracking-wide uppercase ${
              darkText ? 'text-indigo-600' : 'text-indigo-200'
            }`}
          >
            Exhibition Lead Desk
          </div>
        </div>
      )}
    </div>
  );
};
