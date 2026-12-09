import React from 'react';
import { MaterialType, WeaponCategory } from '../types/game';

export const WeaponSilhouette: React.FC<{
  kind: WeaponCategory | 'pickaxe';
  specId?: string;
  color?: string;
  className?: string;
}> = ({ kind, specId = '', color = '#FFFFFF', className = 'w-8 h-5' }) => {
  if (kind === 'pickaxe') {
    return (
      <svg viewBox="0 0 36 28" className={className} fill="none">
        <path
          d="M7 24L21 10M15 6C20 4 27 6 31 12L26 14C23 10 19 9 15 10L12 13C11 9 12 7 15 6Z"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={color}
          fillOpacity="0.25"
        />
      </svg>
    );
  }
  if (kind === 'melee') {
    return (
      <svg viewBox="0 0 40 24" className={className} fill="none">
        <path
          d="M5 19L11 13M8 10L14 16M11 13L33 3L36 4L35 7L14 16"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="#FDE047"
          fillOpacity="0.35"
        />
        <circle cx="7" cy="17" r="2" fill="#EF4444" stroke={color} strokeWidth="1.2" />
      </svg>
    );
  }
  if (kind === 'ar') {
    return (
      <svg viewBox="0 0 44 20" className={className} fill={color}>
        <path d="M2 7H10L12 5H27L29 7H41V10H31L29 12H24L25 18H21L19 12H15L12 17H9L10 12H2V7Z" />
        <rect x="17" y="2" width="7" height="2.5" rx="0.8" />
      </svg>
    );
  }
  if (kind === 'pistol') {
    return (
      <svg viewBox="0 0 36 20" className={className} fill={color}>
        <path d="M5 5H30V9.5H17L14 16H9.5L11 9.5H5V5Z" />
        <rect x="26" y="3.5" width="3" height="1.5" rx="0.5" />
      </svg>
    );
  }
  if (kind === 'ammo') {
    const isHeavy = specId.includes('heavy');
    return (
      <svg viewBox="0 0 28 28" className={className} fill="none">
        {[-5, 0, 5].map((dx, i) => (
          <g key={i} transform={`translate(${dx}, 0)`}>
            <rect
              x="12"
              y="10"
              width="4"
              height="12"
              rx="0.8"
              fill={isHeavy ? '#EF4444' : '#FACC15'}
              stroke="#090D16"
              strokeWidth="1.2"
            />
            <polygon points="12,10 14,5 16,10" fill={isHeavy ? '#FACC15' : '#EA580C'} />
          </g>
        ))}
      </svg>
    );
  }
  if (kind === 'material') {
    const mat: MaterialType = specId.includes('stone')
      ? 'stone'
      : specId.includes('metal')
        ? 'metal'
        : 'wood';
    return <MaterialSvgIcon mat={mat} className={className} />;
  }
  if (kind === 'shotgun') {
    const isMidgard = specId === 'shotgun_midgard';
    return (
      <svg viewBox="0 0 44 20" className={className} fill={color}>
        <path d="M2 10L9 7H39V10H29L27 12H16L10 17H6L8 12H2V10Z" />
        <rect x="20" y="10.5" width="9" height="2.5" rx="1" fillOpacity="0.7" />
        {isMidgard && (
          <>
            <circle cx="15" cy="8.5" r="1.4" fill="#FF2E88" />
            <circle cx="21" cy="8.5" r="1.4" fill="#00D4FF" />
            <circle cx="27" cy="8.5" r="1.4" fill="#FDE047" />
          </>
        )}
      </svg>
    );
  }
  if (kind === 'smg') {
    return (
      <svg viewBox="0 0 40 20" className={className} fill={color}>
        <path d="M6 6H28V9H36V11H27L25 13H21L22 18H18.5L17.5 13H13L11 18H8L9.5 11H6V6Z" />
        <rect x="14" y="3" width="5" height="2.5" rx="0.5" />
      </svg>
    );
  }
  if (kind === 'sniper') {
    return (
      <svg viewBox="0 0 48 20" className={className} fill={color}>
        <path d="M2 8H11L13 7H46V9.5H27L24 12H17L12 17H8L10 12H2V8Z" />
        <rect x="15" y="3" width="13" height="3" rx="1" />
        <rect x="18" y="6" width="2" height="1.5" />
        <rect x="24" y="6" width="2" height="1.5" />
      </svg>
    );
  }
  if (kind === 'launcher') {
    return (
      <svg viewBox="0 0 44 20" className={className} fill={color}>
        <rect x="4" y="5" width="32" height="7" rx="1.5" />
        <path d="M36 4L42 8.5L36 13V4Z" />
        <rect x="14" y="12" width="4" height="6" rx="1" />
        <rect x="24" y="12" width="4" height="5" rx="1" />
      </svg>
    );
  }
  // Heals
  if (specId.includes('shield') || specId.includes('slurp')) {
    return (
      <svg viewBox="0 0 28 28" className={className} fill="none">
        <rect x="9" y="3" width="10" height="4" rx="1" fill={color} />
        <path
          d="M7 9H21L23 15V23C23 24.5 21.5 25.5 20 25.5H8C6.5 25.5 5 24.5 5 23V15L7 9Z"
          fill={color}
          fillOpacity="0.35"
          stroke={color}
          strokeWidth="2"
        />
        <path d="M14 13V21M10 17H18" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none">
      <rect x="4" y="7" width="20" height="14" rx="3" fill={color} fillOpacity="0.3" stroke={color} strokeWidth="2" />
      <path d="M14 10V18M10 14H18" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
};

export const MaterialSvgIcon: React.FC<{ mat: MaterialType; className?: string }> = ({
  mat,
  className = 'w-4 h-4',
}) => {
  if (mat === 'wood') {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="none">
        <rect x="2" y="3" width="16" height="5" rx="1" fill="#F59E0B" stroke="#090D16" strokeWidth="1.5" />
        <rect x="2" y="11" width="16" height="6" rx="1" fill="#D97706" stroke="#090D16" strokeWidth="1.5" />
      </svg>
    );
  }
  if (mat === 'stone') {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="none">
        <rect x="2" y="3" width="9" height="6" rx="1" fill="#CBD5E1" stroke="#090D16" strokeWidth="1.5" />
        <rect x="12" y="3" width="6" height="6" rx="1" fill="#94A3B8" stroke="#090D16" strokeWidth="1.5" />
        <rect x="2" y="10" width="6" height="7" rx="1" fill="#94A3B8" stroke="#090D16" strokeWidth="1.5" />
        <rect x="9" y="10" width="9" height="7" rx="1" fill="#E2E8F0" stroke="#090D16" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" className={className} fill="none">
      <polygon
        points="4,2 16,2 18,10 16,18 4,18 2,10"
        fill="#38BDF8"
        stroke="#090D16"
        strokeWidth="1.6"
      />
      <circle cx="6.5" cy="6.5" r="1.3" fill="#090D16" />
      <circle cx="13.5" cy="13.5" r="1.3" fill="#090D16" />
    </svg>
  );
};

export const ComicSkullSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M12 2.5C6.8 2.5 3.5 6.1 3.5 10.6C3.5 13.4 4.8 15.5 6.8 16.8V20.5H17.2V16.8C19.2 15.5 20.5 13.4 20.5 10.6C20.5 6.1 17.2 2.5 12 2.5Z"
      fill="#FF3366"
      stroke="#090D16"
      strokeWidth="2"
    />
    <circle cx="8.6" cy="11.2" r="2.1" fill="#090D16" />
    <circle cx="15.4" cy="11.2" r="2.1" fill="#090D16" />
    <path d="M10 17.5V20.5M14 17.5V20.5" stroke="#090D16" strokeWidth="1.8" />
  </svg>
);

export const BossSkullSvg: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" className={className} fill="none">
    <path d="M5 9L2 3L8.5 6.5" fill="#FDE047" stroke="#090D16" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M23 9L26 3L19.5 6.5" fill="#FDE047" stroke="#090D16" strokeWidth="1.6" strokeLinejoin="round" />
    <path
      d="M14 5C8.5 5 5.2 8.7 5.2 13.2C5.2 16.1 6.7 18.2 8.6 19.6V23.5H19.4V19.6C21.3 18.2 22.8 16.1 22.8 13.2C22.8 8.7 19.5 5 14 5Z"
      fill="#FF2E88"
      stroke="#090D16"
      strokeWidth="2"
    />
    <circle cx="10.4" cy="13.6" r="2.2" fill="#00D4FF" stroke="#090D16" strokeWidth="1" />
    <circle cx="17.6" cy="13.6" r="2.2" fill="#00D4FF" stroke="#090D16" strokeWidth="1" />
    <path d="M11.5 20V23.5M14 20V23.5M16.5 20V23.5" stroke="#090D16" strokeWidth="1.8" />
  </svg>
);

export const ComicStormSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M13 2L4.5 13.5H11.5L10 22L19.5 10.5H12.5L13 2Z"
      fill="#C084FC"
      stroke="#090D16"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);
