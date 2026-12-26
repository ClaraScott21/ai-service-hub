import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { AgentProfile } from "@shared/types";
import { formatUsdcPrice } from "../../lib/format";
import { AgentLogo, agentHue } from "./AgentLogo";

const CARD_WIDTH = 256;
/** Pixels that the back of the ring is higher than the middle, so its cards show. */
const LIFT = 18;
/** Degrees per second. Slow enough to read the card in front. */
const SPIN_SPEED = 8;
/** Waits this long after a button or a swipe before it spins again. */
const REST_MS = 6000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const ROUND_BUTTON =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-200 transition hover:border-cyan-400 hover:text-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300";

function useReducedMotion(): boolean {
  const [isReduced, setIsReduced] = useState(() => window.matchMedia(REDUCED_MOTION).matches);
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const update = () => setIsReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isReduced;
}

/** Both sides of one card. The back shows only the logo, so no text is ever mirrored. */
function CarouselCard({ agent, hue }: { agent: AgentProfile; hue: number }) {
  const face =
    "absolute inset-0 overflow-hidden rounded-2xl border [backface-visibility:hidden] [-webkit-backface-visibility:hidden]";
  return (
    <>
      <article
        className={`${face} flex flex-col p-3.5`}
        style={{
          borderColor: `hsl(${hue} 70% 45%)`,
          background: `linear-gradient(150deg, hsl(${hue} 55% 17%), #0b1020 65%)`,
        }}
      >
        <div className="flex items-center gap-3">
          <AgentLogo agent={agent} hue={hue} className="h-12 w-12 shrink-0" />
          <div className="min-w-0">
            <h4 className="line-clamp-2 break-words text-sm font-semibold leading-tight text-slate-50">
              {agent.name}
            </h4>
            <p className="mt-0.5 text-sm font-semibold" style={{ color: `hsl(${hue} 90% 75%)` }}>
              {formatUsdcPrice(agent.priceUsdc)}
            </p>
          </div>
        </div>
        <p className="mt-2 line-clamp-3 break-words text-xs leading-snug text-slate-300">
          {agent.description}
        </p>
        <ul aria-label="Skills" className="mt-auto flex max-h-[3.1rem] flex-wrap gap-1 overflow-hidden pt-1">
          {agent.capabilities.map((skill, index) => (
            <li
              key={index}
              className="max-w-full truncate rounded-full bg-slate-800/90 px-2 py-0.5 text-[11px] text-slate-200"
            >
              {skill}
            </li>
          ))}
        </ul>
      </article>
      <div
        aria-hidden="true"
        className={`${face} flex items-center justify-center [transform:rotateY(180deg)]`}
        style={{
          borderColor: `hsl(${hue} 50% 30%)`,
          background: `radial-gradient(circle, hsl(${hue} 50% 14%), #0b1020 75%)`,
        }}
      >
        <AgentLogo agent={agent} hue={hue} className="h-24 w-24 opacity-60" />
      </div>
    </>
  );
}

/** A 3D ring of the agents that the backend returned. The 3D itself is plain CSS. */
export function AgentCarousel({ agents }: { agents: AgentProfile[] }) {
  const count = agents.length;
  const step = 360 / count;
  const canTurn = count > 1;
  // Wide enough that cards next to each other do not touch.
  const radius =
    count > 2 ? Math.max(170, (CARD_WIDTH / 2 + 10) / Math.tan(Math.PI / count)) : 90;

  const isReduced = useReducedMotion();
  const [isPaused, setIsPaused] = useState(false);
  const isStopped = isReduced || isPaused || !canTurn;

  const stageRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLUListElement>(null);
  // Kept out of React state, because it changes on every frame.
  const motion = useRef({
    angle: 0,
    target: null as number | null,
    isHovered: false,
    isFocused: false,
    restUntil: 0,
    drag: null as { id: number; x: number; angle: number; hasMoved: boolean } | null,
  });

  useEffect(() => {
    let frame = 0;
    let last = 0;
    // A big ring needs less tilt for the same lift.
    const tilt = (Math.asin(LIFT / radius) * 180) / Math.PI;
    const tick = (now: number) => {
      const state = motion.current;
      const seconds = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!state.drag?.hasMoved) {
        if (state.target !== null) {
          const left = state.target - state.angle;
          state.angle += isReduced ? left : left * (1 - Math.exp(-7 * seconds));
          if (Math.abs(state.target - state.angle) < 0.05) {
            state.angle = state.target;
            state.target = null;
          }
        } else if (!isStopped && !state.isHovered && !state.isFocused && now > state.restUntil) {
          state.angle -= SPIN_SPEED * seconds;
        }
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(0, ${-LIFT}px, ${-radius}px) rotateX(${-tilt}deg) rotateY(${state.angle}deg)`;
      }
      frame = requestAnimationFrame(tick);
    };
    // No work while the carousel is off screen or its page is hidden.
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    });
    if (stageRef.current) observer.observe(stageRef.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [isReduced, isStopped, radius]);

  /** Brings a card to the front: 1 for the next one, -1 for the one before, 0 for the nearest. */
  function turn(cards: number) {
    const state = motion.current;
    const from = Math.round((state.target ?? state.angle) / step);
    state.target = (from - cards) * step;
    state.restUntil = performance.now() + REST_MS;
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!canTurn || !event.isPrimary || event.button !== 0) return;
    const { angle } = motion.current;
    motion.current.drag = { id: event.pointerId, x: event.clientX, angle, hasMoved: false };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = motion.current;
    if (!state.drag || state.drag.id !== event.pointerId) return;
    const distance = event.clientX - state.drag.x;
    if (!state.drag.hasMoved) {
      if (Math.abs(distance) < 8) return;
      state.drag.hasMoved = true;
      state.target = null;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    // Dragging by one card width turns by one card.
    state.angle = state.drag.angle + (distance / CARD_WIDTH) * step;
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const state = motion.current;
    if (!state.drag || state.drag.id !== event.pointerId) return;
    const { x, angle, hasMoved } = state.drag;
    state.drag = null;
    if (!hasMoved) return;
    const distance = event.type === "pointercancel" ? 0 : event.clientX - x;
    // A short swipe also goes to the next card.
    if (Math.abs(distance) > 30 && Math.abs(distance) < CARD_WIDTH / 2) {
      state.angle = angle + (distance / CARD_WIDTH) * step;
      state.target = (Math.round(angle / step) + Math.sign(distance)) * step;
      state.restUntil = performance.now() + REST_MS;
    } else turn(0);
  }

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label="Agents you can hire"
      className="mx-auto max-w-3xl"
      onPointerEnter={(event) => {
        // A finger has no hover. It would leave the carousel stopped.
        if (event.pointerType === "mouse") motion.current.isHovered = true;
      }}
      onPointerLeave={() => {
        motion.current.isHovered = false;
      }}
      onFocus={(event) => {
        // Only for the keyboard. A mouse click also moves the focus.
        if (event.target.matches(":focus-visible")) motion.current.isFocused = true;
      }}
      onBlur={() => {
        motion.current.isFocused = false;
      }}
    >
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-300">Agents you can hire</h3>
        {canTurn ? (
          <div className="flex items-center gap-2">
            {isReduced ? null : (
              <button
                type="button"
                className="rounded-lg px-2 py-2 text-xs text-slate-400 underline underline-offset-2 hover:text-slate-200"
                onClick={() => setIsPaused((old) => !old)}
              >
                {isPaused ? "Start spinning" : "Stop spinning"}
              </button>
            )}
            <button type="button" aria-label="Previous agent" className={ROUND_BUTTON} onClick={() => turn(-1)}>
              <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M12 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <button type="button" aria-label="Next agent" className={ROUND_BUTTON} onClick={() => turn(1)}>
              <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M8 4l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        ) : null}
      </div>
      <div
        ref={stageRef}
        data-testid="agent-stage"
        className={`relative h-[204px] select-none overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)] [perspective:1100px] [touch-action:pan-y] ${
          canTurn ? "cursor-grab active:cursor-grabbing" : ""
        }`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <ul
          ref={ringRef}
          className="absolute left-1/2 top-[14px] h-[184px] [transform-style:preserve-3d]"
          style={{ width: CARD_WIDTH, marginLeft: -CARD_WIDTH / 2 }}
        >
          {agents.map((agent, index) => (
            <li
              key={agent.id}
              className="absolute inset-0 [transform-style:preserve-3d]"
              style={{ transform: `rotateY(${index * step}deg) translateZ(${radius}px)` }}
            >
              <CarouselCard agent={agent} hue={agentHue(index)} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
