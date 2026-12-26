import { useEffect, useId, useRef } from "react";
import "./klerafi-logo.css";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const FRAME =
  "M222 62Q257 34 293 62L484 383C506 424 488 462 446 462H350L405 396L285 177Q257 141 229 177L109 396L163 462H67C25 462 8 424 28 383Z";
const INNER_EDGE = "M109 390L229 177Q257 141 285 177L405 390";

/** Blinks at random times and lets the eyes follow the mouse. Returns the cleanup. */
function bringToLife(svg: SVGSVGElement, eyes: SVGGElement): () => void {
  let blinkTimer = 0;
  let frame = 0;

  function blinkLater() {
    blinkTimer = window.setTimeout(
      () => {
        eyes.animate(
          [{ transform: "scaleY(1)" }, { transform: "scaleY(0.08)" }, { transform: "scaleY(1)" }],
          { duration: 190, easing: "ease-in-out" }
        );
        blinkLater();
      },
      2200 + Math.random() * 4200
    );
  }

  function follow(event: PointerEvent) {
    if (event.pointerType !== "mouse" || frame) return;
    // At most one update for each screen frame, without a React render.
    frame = requestAnimationFrame(() => {
      frame = 0;
      const box = svg.getBoundingClientRect();
      const x = event.clientX - (box.left + box.width / 2);
      const y = event.clientY - (box.top + box.height / 2);
      const distance = Math.hypot(x, y) + 120;
      svg.style.setProperty("--look-x", ((x / distance) * 20).toFixed(1));
      svg.style.setProperty("--look-y", ((y / distance) * 12).toFixed(1));
    });
  }

  blinkLater();
  window.addEventListener("pointermove", follow, { passive: true });
  return () => {
    clearTimeout(blinkTimer);
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", follow);
  };
}

/** The Klerafi logo, drawn after the logo image. Hidden from screen readers: the name is next to it. */
export function KlerafiLogo({
  isWorking = false,
  className = "",
}: {
  /** The eyes scan left and right. */
  isWorking?: boolean;
  className?: string;
}) {
  const id = `klerafi${useId().replace(/:/g, "")}`;
  const svgRef = useRef<SVGSVGElement>(null);
  const eyesRef = useRef<SVGGElement>(null);
  const robotRef = useRef<SVGGElement>(null);
  const bounce = useRef<Animation | null>(null);

  useEffect(() => {
    const setting = window.matchMedia(REDUCED_MOTION);
    let stop: (() => void) | undefined;
    // Also reacts when the user changes the setting while the page is open.
    function update() {
      stop?.();
      stop =
        !setting.matches && svgRef.current && eyesRef.current
          ? bringToLife(svgRef.current, eyesRef.current)
          : undefined;
    }
    update();
    setting.addEventListener("change", update);
    return () => {
      setting.removeEventListener("change", update);
      stop?.();
    };
  }, []);

  function onPointerEnter() {
    if (window.matchMedia(REDUCED_MOTION).matches) return;
    if (bounce.current?.playState === "running") return;
    bounce.current =
      robotRef.current?.animate(
        [
          { transform: "translateY(0) scale(1, 1)" },
          { transform: "translateY(5px) scale(1.06, 0.9)", offset: 0.14 },
          { transform: "translateY(-34px) scale(0.97, 1.05)", offset: 0.4 },
          { transform: "translateY(3px) scale(1.05, 0.93)", offset: 0.66 },
          { transform: "translateY(-10px) scale(1, 1)", offset: 0.82 },
          { transform: "translateY(0) scale(1, 1)" },
        ],
        { duration: 760, easing: "ease-out" }
      ) ?? null;
  }

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 512 512"
      aria-hidden="true"
      focusable="false"
      className={`overflow-visible ${isWorking ? "klerafi-working " : ""}${className}`}
      onPointerEnter={onPointerEnter}
    >
      <defs>
        <linearGradient id={`${id}-fill`} gradientUnits="userSpaceOnUse" x1="20" y1="400" x2="492" y2="400">
          <stop offset="0" stopColor="#00e8e6" />
          <stop offset="0.24" stopColor="#0286c4" />
          <stop offset="0.5" stopColor="#0148c8" />
          <stop offset="0.8" stopColor="#2a22d0" />
          <stop offset="1" stopColor="#b030ff" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} gradientUnits="userSpaceOnUse" x1="20" y1="400" x2="492" y2="400">
          <stop offset="0" stopColor="#19fff4" />
          <stop offset="0.5" stopColor="#0a7bff" />
          <stop offset="0.8" stopColor="#4a3cff" />
          <stop offset="1" stopColor="#e07bff" />
        </linearGradient>
        <radialGradient id={`${id}-tip`}>
          <stop offset="0" stopColor="#c9ffff" />
          <stop offset="0.35" stopColor="#35dcff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#1ea7ff" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-blur`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="13" />
        </filter>
      </defs>

      <g strokeLinejoin="round" strokeLinecap="round">
        {/* Frame */}
        <path d={FRAME} fill="none" stroke={`url(#${id}-edge)`} strokeWidth="16" opacity="0.75" filter={`url(#${id}-blur)`} />
        <path d={FRAME} fill={`url(#${id}-fill)`} />
        <path d="M72 408L257 96L442 408" fill="none" stroke="#03206e" strokeWidth="34" opacity="0.6" filter={`url(#${id}-blur)`} />
        <path d="M109 396L163 462H73Z" fill="#0a63c4" />
        <path d="M405 396L350 462H441Z" fill="#2a2bd0" />
        <path d={FRAME} fill="none" stroke={`url(#${id}-edge)`} strokeWidth="6" />
        <path d={INNER_EDGE} fill="none" stroke="#12a5ff" strokeWidth="11" />
        <path d={INNER_EDGE} fill="none" stroke="#b5fbff" strokeWidth="4" />
        <path d="M224 60Q257 36 291 60M20 405C14 440 34 461 67 461H160M353 461H446C479 461 498 440 492 405" fill="none" stroke="#ffffff" strokeWidth="5" />

        {/* Robot: bounce > float > antenna and head > eyes */}
        <g ref={robotRef} style={{ transformOrigin: "257px 431px" }}>
          <g className="klerafi-float">
            <g className="klerafi-antenna">
              <path d="M257 314V274" fill="none" stroke="#0fb4ff" strokeWidth="19" strokeLinecap="butt" />
              <path d="M257 314V274" fill="none" stroke="#8ffcff" strokeWidth="6" strokeLinecap="butt" />
              <circle className="klerafi-tip" cx="257" cy="248" r="54" fill={`url(#${id}-tip)`} />
              <circle cx="257" cy="248" r="19" fill="#066487" stroke="#0fb4ff" strokeWidth="16" />
              <circle cx="257" cy="248" r="20" fill="none" stroke="#7df8ff" strokeWidth="6" />
              <circle className="klerafi-tip" cx="257" cy="248" r="12" fill="#c9ffff" />
            </g>
            <rect x="153" y="317" width="207" height="111" rx="55" fill="#020e24" stroke="#0fb4ff" strokeWidth="11" />
            <rect x="153" y="317" width="207" height="111" rx="55" fill="none" stroke="#5ff6ff" strokeWidth="6" />
            <g className="klerafi-look">
              <g className="klerafi-scan">
                <g ref={eyesRef} className="klerafi-eyes" fill="#52f99b">
                  <rect x="204" y="351" width="22" height="43" rx="11" />
                  <rect x="288" y="351" width="22" height="43" rx="11" />
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}
