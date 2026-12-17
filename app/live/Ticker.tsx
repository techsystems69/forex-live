"use client";

import { useEffect, useRef, useState } from "react";
import { tickerSecondsPerScreen, type TickerDirection, type TickerSpeed } from "@/lib/ticker-style";

/**
 * Endless scrolling strip. The speed is in screen widths, so it looks the same
 * however much text there is and whatever the TV's resolution.
 */
export default function Ticker({
  speed,
  direction,
  children,
}: {
  speed: TickerSpeed | undefined;
  direction: TickerDirection | undefined;
  children: React.ReactNode;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ viewport: 0, group: 0 });

  useEffect(() => {
    const viewport = viewportRef.current;
    const group = groupRef.current;
    if (!viewport || !group) return;
    // offsetWidth ignores the 90° turn used for portrait screens.
    const observer = new ResizeObserver(() =>
      setSize({ viewport: viewport.offsetWidth, group: group.offsetWidth })
    );
    observer.observe(viewport);
    observer.observe(group);
    return () => observer.disconnect();
  }, []);

  // Short text is repeated until it fills the screen, so no blank gap scrolls past.
  const repeat = size.group > 0 ? Math.max(Math.ceil(size.viewport / size.group), 1) : 1;
  const seconds =
    size.viewport > 0 ? ((repeat * size.group) / size.viewport) * tickerSecondsPerScreen(speed) : 0;

  return (
    <div ref={viewportRef} style={{ overflow: "hidden", flex: 1 }}>
      <div
        style={{
          display: "flex",
          width: "max-content",
          whiteSpace: "nowrap",
          // Direction stays in the shorthand: setting the shorthand later would reset it.
          animation: seconds
            ? `ticker ${seconds}s linear infinite ${direction === "right" ? "reverse" : "normal"}`
            : undefined,
        }}
      >
        {/* Two equal halves: the animation moves by exactly one, then starts over. */}
        {Array.from({ length: repeat * 2 }, (_, copy) => (
          <div key={copy} ref={copy === 0 ? groupRef : undefined} style={{ display: "flex" }}>
            {children}
          </div>
        ))}
      </div>
      <style>{`@keyframes ticker { from { transform: translateX(0); } to { transform: translateX(-50%); } }`}</style>
    </div>
  );
}
