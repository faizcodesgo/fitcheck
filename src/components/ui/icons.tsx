/** One small, consistent icon set: 20px grid, 2px round strokes, drawn to match the pen marks. */

export function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  );
}

export function AlertIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 6v5M10 14v.5" />
    </svg>
  );
}

/** The reviewer's pen nib. Used for notes and info toasts. */
export function PenIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 16 15 5l1.5 1.5L5.5 17.5H4z" />
    </svg>
  );
}

export function FileUpIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M14 6h14l10 10v26H14z" />
      <path d="M28 6v10h10" />
      <path d="M26 34V22m-5 5 5-5 5 5" />
    </svg>
  );
}

export function BigAlertIcon() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="17" />
      <path d="M20 11v11M20 28v1" />
    </svg>
  );
}

export function GripIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="5" cy="4" r="1.3" />
      <circle cx="11" cy="4" r="1.3" />
      <circle cx="5" cy="8" r="1.3" />
      <circle cx="11" cy="8" r="1.3" />
      <circle cx="5" cy="12" r="1.3" />
      <circle cx="11" cy="12" r="1.3" />
    </svg>
  );
}

export function ThemeIcon() {
  return (
    <svg className="theme-ic" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="6.5" />
      <path d="M10 3.5a6.5 6.5 0 0 1 0 13z" />
    </svg>
  );
}

export function GearIcon() {
  return (
    <svg className="gear-ic" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="2.6" />
      <path d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.5 1.5M13.8 13.8l1.5 1.5M4.7 15.3l1.5-1.5M13.8 6.2l1.5-1.5" strokeLinecap="round" />
    </svg>
  );
}

export function BrandMark({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" />
      <path d="M8 17l5 5L24 9" />
    </svg>
  );
}

const ATS_PATHS = {
  pass: "M3.5 8.5l3 3 6-7",
  warn: "M8 4v5M8 12v.5",
  fail: "M4.5 4.5l7 7M11.5 4.5l-7 7",
} as const;

export function AtsIcon({ status }: { status: keyof typeof ATS_PATHS }) {
  return (
    <span className="ats-ic" aria-hidden="true">
      <svg viewBox="0 0 16 16">
        <path d={ATS_PATHS[status]} />
      </svg>
    </span>
  );
}
