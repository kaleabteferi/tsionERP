// Brand mark used in navigation and on page headers.
export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <div
      className="shrink-0 rounded-[9px] bg-seal text-grain-100 flex items-center justify-center font-semibold select-none shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)]"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.52), lineHeight: 1 }}
      aria-label="Tsion"
    >
      T
    </div>
  );
}
