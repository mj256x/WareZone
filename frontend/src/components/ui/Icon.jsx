const PATHS = {
    dashboard: (<>
      <rect x="3" y="3" width="7" height="9" rx="1.8"/>
      <rect x="14" y="3" width="7" height="5" rx="1.8"/>
      <rect x="14" y="12" width="7" height="9" rx="1.8"/>
      <rect x="3" y="16" width="7" height="5" rx="1.8"/>
    </>),
    box: (<>
      <path d="M21 8 12 3 3 8l9 5 9-5Z"/>
      <path d="M3 8v8l9 5 9-5V8"/>
      <path d="M12 13v8"/>
    </>),
    layers: (<>
      <path d="m12 3 9 5-9 5-9-5 9-5Z"/>
      <path d="m3 12.5 9 5 9-5"/>
      <path d="m3 17 9 5 9-5"/>
    </>),
    truck: (<>
      <path d="M2 6h12v10H2z"/>
      <path d="M14 9.5h4l3 3.5v3h-7"/>
      <circle cx="7" cy="18" r="2"/>
      <circle cx="17.5" cy="18" r="2"/>
    </>),
    file: (<>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/>
      <path d="M14 3v5h5"/>
      <path d="M9 13h6M9 17h6"/>
    </>),
    list: (<>
      <path d="M9 6h12M9 12h12M9 18h12"/>
      <path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>
    </>),
    factory: (<>
      <path d="M3 21V11l6 3.5V11l6 3.5V5h5v16Z"/>
      <path d="M7 18h.01M12 18h.01M17 18h.01"/>
    </>),
    shield: (<>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6L12 3Z"/>
      <path d="m9 12 2.2 2.2L15.5 10"/>
    </>),
    users: (<>
      <path d="M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1"/>
      <circle cx="9.5" cy="8" r="3.5"/>
      <path d="M21 20v-1a4 4 0 0 0-3-3.9M16 4.2a3.5 3.5 0 0 1 0 7.6"/>
    </>),
    settings: (<>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9"/>
      <circle cx="15" cy="7" r="2"/>
      <circle cx="9" cy="17" r="2"/>
    </>),
    audit: (<>
      <path d="M9 3h6v3H9z"/>
      <path d="M15 4.5h1.5A1.5 1.5 0 0 1 18 6v0M9 4.5H7.5A1.5 1.5 0 0 0 6 6v14.5A1.5 1.5 0 0 0 7.5 22h9a1.5 1.5 0 0 0 1.5-1.5V6"/>
      <path d="M9.5 12h5M9.5 16h3"/>
    </>),
    menu: <path d="M4 6h16M4 12h16M4 18h10"/>,
    sun: (<>
      <circle cx="12" cy="12" r="4"/>
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>
    </>),
    moon: <path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a7 7 0 0 0 9.7 9.7Z"/>,
    globe: (<>
      <circle cx="12" cy="12" r="9"/>
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/>
    </>),
    close: <path d="M18 6 6 18M6 6l12 12"/>,
    logout: (<>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
      <path d="m16 17 5-5-5-5M21 12H9"/>
    </>),
    alert: (<>
      <path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>
      <path d="M12 9.5v4M12 17h.01"/>
    </>),
};
export function Icon({ name, size = 18 }) {
    return (<svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>);
}
/** Factory-skyline brand mark (matches /favicon.svg). */
export function BrandMark({ size = 20 }) {
    return (<svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M3 20V10.5l5.5 3.3V10.5L14 13.8V5h3.5l.5 0h3v15z"/>
      <path d="M7 17h2v3H7zM11.5 17h2v3h-2z" fill="var(--color-primary)" opacity=".55"/>
    </svg>);
}
