// Cohesive 1.85px-stroke vector SVG icon set for Moni Lodge public UI.
// Replaces OS-dependent Unicode emojis with crisp, themeable icons.

function SvgBase({ size = 18, className = '', children, viewBox = '0 0 24 24' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`ml-icon ${className}`.trim()}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function MapPinIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M12 21s7-5.6 7-11.2A7 7 0 0 0 5 9.8C5 15.4 12 21 12 21Z" />
      <circle cx="12" cy="9.8" r="2.5" />
    </SvgBase>
  );
}

export function PhoneIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M22 16.92v2.6a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 3.78 2 2 0 0 1 4.11 1.6h2.6a2 2 0 0 1 2 1.72c.12.9.33 1.78.63 2.62a2 2 0 0 1-.45 2.11L7.7 9.24a16 16 0 0 0 6 6l1.19-1.19a2 2 0 0 1 2.11-.45c.84.3 1.72.51 2.62.63A2 2 0 0 1 22 16.92Z" />
    </SvgBase>
  );
}

export function WhatsAppIcon({ size = 18, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`ml-icon ${className}`.trim()}
      aria-hidden="true"
    >
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1Zm0 0a5 5 0 0 0 5 5m0 0h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1Z" />
    </svg>
  );
}

export function VideoIcon(props) {
  return (
    <SvgBase {...props}>
      <rect x="2.5" y="5.5" width="13.5" height="13" rx="2.5" />
      <path d="m16 10.2 5.5-3.2v10L16 13.8" />
    </SvgBase>
  );
}

export function PlayIcon({ size = 18, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={`ml-icon ${className}`.trim()}
      aria-hidden="true"
    >
      <path d="M8 5.2v13.6c0 .8.88 1.28 1.56.84l10.6-6.8a1 1 0 0 0 0-1.68L9.56 4.36A1 1 0 0 0 8 5.2Z" />
    </svg>
  );
}

export function PhotoIcon(props) {
  return (
    <SvgBase {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <circle cx="8.5" cy="9.5" r="1.6" />
      <path d="m21 15.5-4.8-4.5L7 20" />
    </SvgBase>
  );
}

export function ExpandIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </SvgBase>
  );
}

export function CloseIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M18 6 6 18M6 6l12 12" />
    </SvgBase>
  );
}

export function LockIcon(props) {
  return (
    <SvgBase {...props}>
      <rect x="4.5" y="11" width="15" height="10" rx="2.4" />
      <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
    </SvgBase>
  );
}

export function ArrowLeftIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M19 12H5M11.5 18.5 5 12l6.5-6.5" />
    </SvgBase>
  );
}

export function ArrowRightIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M5 12h14m-6.5-6.5L19 12l-6.5 6.5" />
    </SvgBase>
  );
}

export function ArrowUpRightIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M7 17 17 7M9 7h8v8" />
    </SvgBase>
  );
}

export function ExternalLinkIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M14 4h6v6M10 14 20 4M19 13.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V6.5A1.5 1.5 0 0 1 5 5h5.5" />
    </SvgBase>
  );
}

export function HomeIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="m3 10.5 9-7.5 9 7.5" />
      <path d="M5.5 9V20h13V9" />
      <path d="M9.5 20v-5.5h5V20" />
    </SvgBase>
  );
}

export function FloorPlanIcon(props) {
  return (
    <SvgBase {...props}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 10h11M14 3v12M9 10v11M14 15h4" />
    </SvgBase>
  );
}

export function BedIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M3 7v11M21 11v7M3 14h18" />
      <path d="M6.5 14v-3.5A1.5 1.5 0 0 1 8 9h10a3 3 0 0 1 3 3v2" />
      <path d="M6.5 11H10" />
    </SvgBase>
  );
}

export function SofaIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M4 11V7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5V11" />
      <path d="M2.5 11.5A1.5 1.5 0 0 1 4 10h.5A1.5 1.5 0 0 1 6 11.5V14h12v-2.5a1.5 1.5 0 0 1 1.5-1.5h.5a1.5 1.5 0 0 1 1.5 1.5V17H2.5v-5.5Z" />
      <path d="M5 17v2.5M19 17v2.5" />
    </SvgBase>
  );
}

export function BathIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M4 12h16v2.5A4.5 4.5 0 0 1 15.5 19h-7A4.5 4.5 0 0 1 4 14.5V12Z" />
      <path d="M6 12V6a2 2 0 0 1 2-2h1.5a2 2 0 0 1 2 2v.5" />
      <path d="M7 19v2M17 19v2" />
    </SvgBase>
  );
}

export function BalconySunIcon(props) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="10" r="3.5" />
      <path d="M12 3v1.8M12 15.2V17M5.5 10H3.7M20.3 10h-1.8M7.4 5.4 6.1 4.1M17.9 15.9l-1.3-1.3M16.6 5.4l1.3-1.3M6.1 15.9l1.3-1.3" />
      <path d="M4 20h16" />
    </SvgBase>
  );
}

export function FlameIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M12 21c3.9 0 6.5-2.6 6.5-6.2 0-3.7-2.8-6.6-4.5-8.8-.4 2-1.4 3.1-2.5 3.4-.3-2.5-1.5-4.6-3-6.4C6.4 6.2 5.5 9.8 5.5 14.8 5.5 18.4 8.1 21 12 21Z" />
    </SvgBase>
  );
}

export function BoltIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M13 2 4.5 13.5H12L11 22l8.5-11.5H12L13 2Z" />
    </SvgBase>
  );
}

export function DropletIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M12 2.8S5.5 10 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10 12 2.8 12 2.8Z" />
    </SvgBase>
  );
}

export function ShieldCheckIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M12 2.5 4.5 5.8v5.6c0 5 3.2 8.7 7.5 10.1 4.3-1.4 7.5-5.1 7.5-10.1V5.8L12 2.5Z" />
      <path d="m9 12.2 2.1 2.1 4.2-4.4" />
    </SvgBase>
  );
}

export function ReceiptIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M5 3h14v18l-2.4-1.6L14.3 21 12 19.4 9.7 21l-2.3-1.6L5 21V3Z" />
      <path d="M8.5 8h7M8.5 12h7M8.5 16h4.5" />
    </SvgBase>
  );
}

export function CheckCircleIcon(props) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.4 12.2 2.4 2.5 4.9-5.1" />
    </SvgBase>
  );
}

export function CalendarIcon(props) {
  return (
    <SvgBase {...props}>
      <rect x="3.5" y="4.5" width="17" height="16" rx="2.4" />
      <path d="M8 2.8v3.4M16 2.8v3.4M3.5 9.5h17" />
    </SvgBase>
  );
}

export function CopyIcon(props) {
  return (
    <SvgBase {...props}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </SvgBase>
  );
}

export function CheckIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M20 6 9 17l-5-5" />
    </SvgBase>
  );
}

export function ShareIcon(props) {
  return (
    <SvgBase {...props}>
      <circle cx="18" cy="5" r="2.6" />
      <circle cx="6" cy="12" r="2.6" />
      <circle cx="18" cy="19" r="2.6" />
      <path d="m8.3 13.4 7.4 4.2M15.7 6.4l-7.4 4.2" />
    </SvgBase>
  );
}

export function CarIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M5 16.5H3.5V12l2.1-5.2A2 2 0 0 1 7.4 5.5h9.2a2 2 0 0 1 1.8 1.3L20.5 12v4.5H19" />
      <circle cx="7.5" cy="16.5" r="2" />
      <circle cx="16.5" cy="16.5" r="2" />
      <path d="M9.5 16.5h5M4.5 11.5h15" />
    </SvgBase>
  );
}

export function ZoomInIcon(props) {
  return (
    <SvgBase {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8M11 8v6M8 11h6" />
    </SvgBase>
  );
}

export function ZoomOutIcon(props) {
  return (
    <SvgBase {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8M8 11h6" />
    </SvgBase>
  );
}

export function CompassIcon(props) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="12" r="9" />
      <polygon points="15.8 8.2 13.6 13.6 8.2 15.8 10.4 10.4 15.8 8.2" />
    </SvgBase>
  );
}

export function Cube3DIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M12 2.5 20.5 7.2v9.6L12 21.5l-8.5-4.7V7.2L12 2.5Z" />
      <path d="M12 12 20.5 7.2M12 12 3.5 7.2M12 12v9.5" />
    </SvgBase>
  );
}

export function ChevronDownIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="m6 9 6 6 6-6" />
    </SvgBase>
  );
}

export function SearchIcon(props) {
  return (
    <SvgBase {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
    </SvgBase>
  );
}

export function EyeIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </SvgBase>
  );
}

export function EyeOffIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M17.94 17.94A10.1 10.1 0 0 1 12 19.5C5.6 19.5 2 12 2 12a18.4 18.4 0 0 1 5.06-5.94" />
      <path d="M9.9 4.74A9.8 9.8 0 0 1 12 4.5c6.4 0 10 7.5 10 7.5a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="m2 2 20 20" />
    </SvgBase>
  );
}

export function LogoutIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5M21 12H9" />
    </SvgBase>
  );
}

export function EditIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </SvgBase>
  );
}

export function TrashIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M3 6h18M8 6V4a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 4v2" />
      <path d="M19 6v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    </SvgBase>
  );
}

export function PlusIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M12 5v14M5 12h14" />
    </SvgBase>
  );
}

export function RefreshIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M21 12a9 9 0 0 1-15.4 6.4L3 16" />
      <path d="M3 12a9 9 0 0 1 15.4-6.4L21 8" />
      <path d="M21 3v5h-5M3 21v-5h5" />
    </SvgBase>
  );
}

export function UploadIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m17 8-5-5-5 5M12 3v12" />
    </SvgBase>
  );
}

export function DownloadIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5M12 15V3" />
    </SvgBase>
  );
}

export function FolderIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2Z" />
    </SvgBase>
  );
}

export function SlidersIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" />
      <path d="M1 14h6M9 8h6M17 16h6" />
    </SvgBase>
  );
}

export function WalletIcon(props) {
  return (
    <SvgBase {...props}>
      <rect x="2.5" y="5.5" width="19" height="14" rx="2.5" />
      <path d="M16 12.5h5.5M6 5.5l10-2.5v2.5" />
      <circle cx="16.5" cy="12.5" r="1" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}

export function UsersIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </SvgBase>
  );
}

export function BellIcon(props) {
  return (
    <SvgBase {...props}>
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </SvgBase>
  );
}

/** Remove leading Unicode emojis/dingbats from stored DB strings so clean vector icons can pair with them. */
export function stripLeadingEmoji(str = '') {
  return String(str || '')
    .replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F\s]+/u, '')
    .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F]+/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
