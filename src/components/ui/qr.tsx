import qrcode from 'qrcode-generator'
import { useMemo } from 'react'
import { cn } from '../../lib/utils'

export function QrCode({ value, size = 150, className, label, dark = 'transparent', quiet = true }: { value: string; size?: number; className?: string; label?: string; dark?: string; quiet?: boolean }) {
  const html = useMemo(() => {
    try {
      const qr = qrcode(0, 'M')
      qr.addData(value)
      qr.make()
      return qr.createSvgTag({ cellSize: 4, margin: quiet ? 1 : 0, scalable: true })
    } catch {
      return ''
    }
  }, [value, quiet])
  return (
    <div
      className={cn('qrcode-tile inline-grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-1.5', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `QR code: ${value}`}
      data-dark={dark}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
