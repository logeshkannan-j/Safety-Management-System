import { Sparkles } from 'lucide-react'
import { cn } from '../../lib/utils'

/**
 * Biggie's 2D avatar mark, used for compact chat message avatars and as the
 * honest fallback when WebGL is unavailable. The live companion itself is the
 * Three.js robot in `Biggie3D.tsx`.
 */
export function BiggieBadge({ size = 36, className, animated = false }: { size?: number; className?: string; animated?: boolean }) {
  return (
    <span
      role="img"
      aria-label="Biggie, SENTRAVA site safety companion"
      className={cn(
        'relative inline-grid shrink-0 place-items-center rounded-[30%] bg-[linear-gradient(135deg,#8DB9F0_0%,#C9C2F2_48%,#F5B69E_100%)] text-[#13213A] shadow-[0_10px_24px_-12px_rgba(47,101,157,.75),inset_0_1px_0_rgba(255,255,255,.7)]',
        animated && 'biggie-badge--animated',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <span className="font-display font-extrabold leading-none tracking-[-0.04em]" style={{ fontSize: Math.max(11, size * 0.46) }}>B</span>
      <span
        className="absolute -right-1 -top-1 grid place-items-center rounded-full border border-white/80 bg-white text-[#2F659D] shadow-sm"
        style={{ width: Math.max(12, size * 0.38), height: Math.max(12, size * 0.38) }}
        aria-hidden="true"
      >
        <Sparkles size={Math.max(7, size * 0.22)} strokeWidth={2.4} />
      </span>
    </span>
  )
}
