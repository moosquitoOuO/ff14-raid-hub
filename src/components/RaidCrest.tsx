// Decorative original emblems. These are visual accents, not mechanic diagrams.
const glyphs: Record<string, React.ReactNode> = {
  arcadion: <><path d="M-42 29V4l10-10V-23l12 9 20-28 20 28 12-9V-6l10 10v25Z"/><path d="M-32 29V12l17-8 15-24L15 4l17 8v17M-20 29V18L0 8l20 10v11M-46 35H46"/><path d="M0-20v28M-42 4l10 8M42 4l-10 8"/><circle r="50" strokeDasharray="9 6" opacity=".42"/></>,
  hub: <><circle r="42" strokeDasharray="11 5"/><path d="M0-46 14-14 46 0 14 14 0 46-14 14-46 0-14-14Z"/><circle r="17"/><path d="M-36-36-23-23M36-36 23-23M36 36 23 23M-36 36-23 23"/><circle r="4" fill="currentColor"/></>,
  tea: <><circle r="19"/><circle r="30" strokeDasharray="4 5"/><path d="M0-36v8M36 0h-8M0 36v-8M-36 0h8M0-21V0L13 9"/><path d="M0-45 45 0 0 45-45 0Z"/></>,
  dsr: <><path d="M0-43-12-23-40-35-27-6-43 11-19 16-9 32 0 42 9 32 19 16 43 11 27-6 40-35 12-23Z"/><path d="M-19-4-5 4-12 19M19-4 5 4 12 19M-11-15 0-22 11-15M0 25V40"/><circle cy="2" r="4" fill="currentColor"/></>,
  top: <><circle r="37" strokeDasharray="18 6 4 6"/><path d="M-35 24H-15L-25 8Q-32-18-12-29Q0-35 12-29Q32-18 25 8L15 24H35M-6-41H6M-6 41H6M-44-10V10M44-10V10"/><circle r="9"/><path d="M-16 0H-9M9 0H16M0-16V-9M0 9V16"/></>,
  fru: <><path d="M0-43 14-18 36-27 31-2 46 17 18 20 0 44-18 20-46 17-31-2-36-27-14-18Z"/><path d="M0-34C-27-12-22 14 0 34C22 14 27-12 0-34Z M0-34V34"/><path d="M-21 0Q0-24 21 0Q0 24-21 0Z"/><circle r="4" fill="currentColor"/></>,
  ucob: <><path d="M0-42-13-15-42-31-27 3-12 18 0 43 12 18 27 3 42-31 13-15Z"/><path d="M-27 3 0-20 27 3M-12 18 0 9 12 18"/><circle r="5"/></>,
  uwu: <><path d="M0-43 31-14 26 24 0 43-26 24-31-14Z"/><path d="M0-26 14 0 0 26-14 0Z M-31-14-14 0-26 24M31-14 14 0 26 24"/></>,
  m5s: <><circle r="31"/><path d="M-43 0H-26L-18-17-7 20 4-31 14 12 23-8 30 0H43"/><circle r="39" strokeDasharray="2 6"/></>,
  m6s: <><path d="M-30 26Q-38-2-17-24 8-41 31-20 43-6 22 9L6 10Q-3 13 1 24 6 40-13 35Z"/><circle cx="-19" cy="-5" r="4"/><circle cx="-9" cy="-20" r="4"/><circle cx="8" cy="-22" r="4"/><circle cx="24" cy="-13" r="4"/><path d="M-6 31 34-18"/></>,
  m7s: <><path d="M0 39V-30M0 8-24-12M0 21 24 0M0-9 22-29"/><path d="M-24-12Q-37-34-13-22L0-9M24 0Q39-22 19-17L0 8M22-29Q9-43 0-30"/><path d="M-30 24-16 33 0 39 16 33 30 24"/></>,
  m8s: <><path d="M-39-28-7-17 0-5 7-17 39-28 27 9 18 28 0 40-18 28-27 9Z"/><path d="M-24-12-11 4-2 4M24-12 11 4 2 4 M-10 20 0 27 10 20 M0-5V12"/></>,
};

export function RaidCrest({ raidId }: { raidId: string }) {
  return (
    <span className="raid-crest" aria-hidden="true">
      <svg viewBox="-70 -70 140 140" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        <circle r="57" opacity=".42"/>
        <circle r="63" strokeDasharray="1 6" opacity=".62"/>
        <path d="M0-67V-53 M0 53V67M-67 0H-53M53 0H67" opacity=".7"/>
        {glyphs[raidId] ?? glyphs.tea}
      </svg>
    </span>
  );
}
