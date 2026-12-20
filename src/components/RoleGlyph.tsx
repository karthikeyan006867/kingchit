import { RoleId } from '../game/types';

export function RoleGlyph({
  roleId,
  size = 18,
  className = '',
}: {
  roleId: RoleId;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {roleId === 'king' && (
        <>
          <path d="M3 17l1.5-9 4.5 4L12 5l3 7 4.5-4L21 17z" fill="currentColor" fillOpacity="0.22" />
          <path d="M4 20h16" />
        </>
      )}
      {roleId === 'queen' && (
        <>
          <path d="M4 17l1.5-7 3.5 3.5L12 6l3 7.5L18.5 10 20 17z" fill="currentColor" fillOpacity="0.2" />
          <circle cx="12" cy="4.5" r="1" fill="currentColor" />
          <path d="M5 20h14" />
        </>
      )}
      {roleId === 'minister' && (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M12 7l4 5-4 5-4-5z" fill="currentColor" fillOpacity="0.28" />
        </>
      )}
      {roleId === 'police' && (
        <>
          <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" fill="currentColor" fillOpacity="0.2" />
          <circle cx="12" cy="11.5" r="2.2" fill="currentColor" />
        </>
      )}
      {roleId === 'thief' && (
        <>
          <path d="M3 11.5c2.5-2.5 5.5-2.5 8 0h2c2.5-2.5 5.5-2.5 8 0v2.5c-2.5 2-5.5 2-8 0h-2c-2.5 2-5.5 2-8 0z" fill="currentColor" fillOpacity="0.25" />
          <circle cx="7.5" cy="12.6" r="1.2" fill="currentColor" />
          <circle cx="16.5" cy="12.6" r="1.2" fill="currentColor" />
        </>
      )}
      {roleId === 'judge' && (
        <>
          <path d="M12 4v15" />
          <path d="M5 8h14" />
          <path d="M8 19h8" />
          <path d="M5 8l-2 5a2 2 0 0 0 4 0L5 8z" />
          <path d="M19 8l-2 5a2 2 0 0 0 4 0l-2-5z" />
        </>
      )}
      {roleId === 'doctor' && (
        <path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z" fill="currentColor" fillOpacity="0.22" />
      )}
      {roleId === 'soldier' && (
        <>
          <path d="M5 19L19 5" />
          <path d="M19 19L5 5" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </>
      )}
    </svg>
  );
}
