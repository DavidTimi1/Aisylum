interface IllustrationProps {
  className?: string;
}

/**
 * Step 1: Scanning a paper official letter inside a viewfinder frame (no gallery copy).
 */
export function ScanLetterIllustration({ className = "w-14 h-14" }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Viewfinder corners */}
      <path d="M12 20V14C12 12.8954 12.8954 12 14 12H20" stroke="var(--local-teal)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M52 20V14C52 12.8954 51.1046 12 50 12H44" stroke="var(--local-teal)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M12 44V50C12 51.1046 12.8954 52 14 52H20" stroke="var(--local-teal)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M52 44V50C52 51.1046 51.1046 52 50 52H44" stroke="var(--local-teal)" strokeWidth="2.5" strokeLinecap="round" />
      {/* Paper sheet */}
      <rect x="20" y="17" width="24" height="30" rx="2.5" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
      <path d="M25 24H39" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      <path d="M25 30H35" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      <path d="M25 36H39" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      {/* Scan laser line */}
      <line x1="16" y1="33" x2="48" y2="33" stroke="var(--local-teal)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Step 2: Ink redaction bars covering personal details while keeping structure readable.
 */
export function RedactionMaskIllustration({ className = "w-14 h-14" }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="14" y="10" width="36" height="44" rx="3" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
      {/* Redacted ink bars */}
      <rect x="20" y="18" width="18" height="5" rx="1.5" fill="currentColor" />
      <path d="M20 28H44" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      <rect x="20" y="33" width="24" height="5" rx="1.5" fill="var(--local-teal)" />
      <path d="M20 43H38" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      {/* Small shield badge */}
      <circle cx="48" cy="46" r="9" fill="var(--local-teal-bg)" stroke="var(--local-teal)" strokeWidth="2" />
      <path d="M44.5 46L47 48.5L51.5 43.5" stroke="var(--local-teal)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Step 3: Evidence-linked calendar deadline & verified document outcome.
 */
export function CalendarVerifyIllustration({ className = "w-14 h-14" }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="12" y="16" width="40" height="36" rx="4" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
      <path d="M12 26H52" stroke="currentColor" strokeWidth="2" />
      <path d="M22 11V19" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M42 11V19" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      {/* Highlighted date cell */}
      <rect x="20" y="32" width="12" height="12" rx="2.5" fill="var(--local-teal-bg)" stroke="var(--local-teal)" strokeWidth="2" />
      <path d="M23.5 38L25.5 40L29 36" stroke="var(--local-teal)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Text lines */}
      <path d="M37 35H45" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      <path d="M37 41H43" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
    </svg>
  );
}

/**
 * Document upload stack illustration for PDF / DOCX / Photo upload card.
 */
export function DocumentStackIllustration({ className = "w-14 h-14" }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="19" y="14" width="28" height="36" rx="3" fill="var(--secondary)" stroke="currentColor" strokeWidth="1.75" opacity="0.6" />
      <rect x="14" y="18" width="28" height="36" rx="3" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
      <path d="M20 27H36" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      <path d="M20 33H32" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      <path d="M20 39H36" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      {/* Up arrow badge */}
      <circle cx="46" cy="44" r="9" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
      <path d="M46 48V40M46 40L42.5 43.5M46 40L49.5 43.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Split-route privacy diagram: Device -> Local Shield OR Masked Cloud.
 */
export function RouteFlowDiagram({
  isLocal,
  className = "w-full h-14",
}: {
  isLocal: boolean;
  className?: string;
}) {
  const accent = isLocal ? "var(--local-teal)" : "var(--cloud-amber)";
  return (
    <svg
      viewBox="0 0 320 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Left Node: Your Device */}
      <rect x="4" y="10" width="84" height="36" rx="8" fill="var(--local-teal-bg)" stroke="var(--local-teal)" strokeWidth="1.75" />
      <text x="46" y="32" textAnchor="middle" fill="var(--local-teal)" fontSize="11" fontWeight="700" fontFamily="Noto Sans, sans-serif">
        Your Device
      </text>

      {/* Connector 1 */}
      <line x1="92" y1="28" x2="122" y2="28" stroke={accent} strokeWidth="2" strokeDasharray={isLocal ? "0" : "4 3"} />
      <polygon points="122,24 130,28 122,32" fill={accent} />

      {/* Center Node: Masking Gate */}
      <rect x="132" y="10" width="68" height="36" rx="8" fill="var(--card)" stroke="currentColor" strokeWidth="1.75" />
      <text x="166" y="32" textAnchor="middle" fill="currentColor" fontSize="10" fontWeight="700" fontFamily="monospace">
        [NAME_1]
      </text>

      {/* Connector 2 */}
      <line x1="204" y1="28" x2="226" y2="28" stroke={accent} strokeWidth="2" strokeDasharray={isLocal ? "0" : "4 3"} />
      <polygon points="226,24 234,28 226,32" fill={accent} />

      {/* Right Node: Local Nano OR Masked Cloud */}
      <rect
        x="236"
        y="10"
        width="80"
        height="36"
        rx="8"
        fill={isLocal ? "var(--local-teal-bg)" : "var(--cloud-amber-bg)"}
        stroke={accent}
        strokeWidth="1.75"
      />
      <text x="276" y="32" textAnchor="middle" fill={accent} fontSize="11" fontWeight="700" fontFamily="Noto Sans, sans-serif">
        {isLocal ? "Local Nano" : "Cloud AI"}
      </text>
    </svg>
  );
}
