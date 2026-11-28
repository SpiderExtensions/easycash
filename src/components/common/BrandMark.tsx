import React from 'react';

export const BrandMark: React.FC<{ size?: number; className?: string }> = ({ size = 32, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="14" className="fill-slate-900 dark:fill-[#0F172A]" />
    <rect x="1.5" y="1.5" width="61" height="61" rx="12.5" className="stroke-slate-700/60" strokeWidth="1.5" />
    <path
      d="M16 22C16 18.6863 18.6863 16 22 16H42C45.3137 16 48 18.6863 48 22V26H34C30.6863 26 28 28.6863 28 32C28 35.3137 30.6863 38 34 38H48V42C48 45.3137 45.3137 48 42 48H22C18.6863 48 16 45.3137 16 42V22Z"
      fill="#2563EB"
    />
    <rect x="31" y="28" width="18" height="8" rx="4" fill="#10B981" />
    <circle cx="35.5" cy="32" r="2" fill="#0A0F1E" />
  </svg>
);
