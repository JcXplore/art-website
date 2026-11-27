/** Fades and lifts its children into view once (driven by MotionProvider). */
export function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div data-reveal="" className={className}>
      {children}
    </div>
  )
}
