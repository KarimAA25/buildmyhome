// Vector recreation of the EdenFrame logo: a cream frame drawn in
// perspective with the lime "door" panel standing open inside it, plus the
// two-tone wordmark. Built as SVG (not the raster file) so it stays crisp at
// every size and the door can animate open on its hinge.

export function EdenFrameMark({ className = "h-8 w-8", animate = true }: { className?: string; animate?: boolean }) {
  return (
    <svg viewBox="0 0 220 265" className={className} aria-hidden>
      <path
        d="M118 244 H21 V79 L199 15 V92"
        fill="none"
        stroke="#F5F2E8"
        strokeWidth={22}
        strokeLinejoin="miter"
        strokeLinecap="butt"
      />
      <g className="door-swing">
        <polygon
          points="130,127 210,87 210,217 130,257"
          fill="#C6F31C"
          className={animate ? "door-open" : undefined}
        />
      </g>
    </svg>
  );
}

export function EdenFrameLogo({
  className = "",
  markClassName = "h-8 w-8",
  textClassName = "text-xl",
  animate = true,
}: {
  className?: string;
  markClassName?: string;
  textClassName?: string;
  animate?: boolean;
}) {
  return (
    <span className={`group inline-flex items-center gap-2.5 ${className}`}>
      <EdenFrameMark className={markClassName} animate={animate} />
      <span className={`font-display font-bold tracking-tight ${textClassName}`}>
        <span className="text-cream">Eden</span>
        <span className="text-eden">Frame</span>
      </span>
    </span>
  );
}
