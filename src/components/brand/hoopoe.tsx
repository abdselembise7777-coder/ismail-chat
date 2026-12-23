import { useId, type CSSProperties } from "react";

const INK = "#12181a";
const APRICOT = "#f28c4d";
const APRICOT_DARK = "#dd7534";
const WHITE = "#ffffff";

const CREST = [
  { angle: -58, length: 132, width: 17 },
  { angle: -36, length: 150, width: 19 },
  { angle: -14, length: 162, width: 20 },
  { angle: 8, length: 166, width: 20 },
  { angle: 30, length: 160, width: 20 },
  { angle: 52, length: 146, width: 19 },
  { angle: 74, length: 126, width: 17 },
];

const WING_BARS = [104, 148, 192, 236, 280, 324];
const WING = "M286 292C300 236 400 250 474 318C532 371 566 424 580 470C506 474 420 458 360 416C306 378 276 338 286 292Z";
const BODY = "M203 236C190 306 214 384 288 424C356 460 440 452 508 414C462 330 392 226 320 186Z";

const FRAMES = {
  full: "22 26 640 502",
  // Cut along the bottom only, so it can rise from behind an edge.
  bust: "22 26 500 330",
};

function feather(length: number, width: number): string {
  const shoulder = length - width;
  return `M0 0C-5 ${-length * 0.35} ${-width} ${-length * 0.62} ${-width} ${-shoulder}A${width} ${width} 0 0 1 ${width} ${-shoulder}C${width} ${-length * 0.62} 5 ${-length * 0.35} 0 0Z`;
}

/** The hoopoe, هدهد, bringing a letter. In Arabic tradition it is the bird that carries messages. */
export function Hoopoe({ frame = "full", className }: { frame?: keyof typeof FRAMES; className?: string }) {
  const id = useId();
  const crestFill = `${id}-crest`;
  const wingClip = `${id}-wing`;
  const bodyClip = `${id}-body`;

  return (
    <svg viewBox={FRAMES[frame]} className={className} aria-hidden focusable="false">
      <defs>
        <linearGradient id={crestFill} x1="0" y1="0" x2="0" y2="1">
          <stop offset=".2" stopColor={INK} />
          <stop offset=".2" stopColor={WHITE} />
          <stop offset=".26" stopColor={WHITE} />
          <stop offset=".26" stopColor={APRICOT} />
        </linearGradient>
        <clipPath id={wingClip}>
          <path d={WING} />
        </clipPath>
        <clipPath id={bodyClip}>
          <path d={BODY} />
        </clipPath>
      </defs>

      <g transform="translate(470 404) rotate(28)">
        <rect x="-10" y="-23" width="216" height="46" rx="10" fill={INK} />
        <rect x="152" y="-23" width="22" height="46" fill={WHITE} />
      </g>
      <g stroke={INK} strokeWidth="9" strokeLinecap="round" fill="none">
        <path d="M330 430V512M330 512L298 520M330 512L352 522" />
        <path d="M392 440V512M392 512L360 520M392 512L414 522" />
      </g>
      <path d={BODY} fill={APRICOT} />
      <g clipPath={`url(#${bodyClip})`}>
        <ellipse cx="372" cy="470" rx="130" ry="46" fill={WHITE} />
      </g>
      <g clipPath={`url(#${wingClip})`}>
        <rect x="260" y="220" width="340" height="270" fill={WHITE} />
        <g fill="none" stroke={INK} strokeWidth="22">
          {WING_BARS.map((radius) => (
            <circle key={radius} cx="282" cy="272" r={radius} />
          ))}
        </g>
        <circle cx="282" cy="272" r="82" fill={APRICOT_DARK} />
      </g>

      <g transform="translate(262 206)">
        {CREST.map(({ angle, length, width }, index) => (
          <path
            key={angle}
            d={feather(length, width)}
            fill={`url(#${crestFill})`}
            className="crest-feather"
            style={{ "--open": `${angle}deg`, "--folded": `${84 + index * 2}deg` } as CSSProperties}
          />
        ))}
      </g>
      <circle cx="262" cy="212" r="60" fill={APRICOT} />

      <g transform="translate(96 268) rotate(-10)">
        <rect x="-62" y="2" width="124" height="82" rx="5" fill={WHITE} stroke={INK} strokeWidth="5" />
        <path d="M-60 6L0 50L60 6" fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      </g>
      <path d="M216 186C164 194 112 230 82 288C126 252 170 234 214 232Z" fill={INK} />
      <circle cx="240" cy="204" r="8" fill={INK} />
      <circle cx="242.5" cy="201.5" r="2.4" fill={WHITE} />
    </svg>
  );
}
