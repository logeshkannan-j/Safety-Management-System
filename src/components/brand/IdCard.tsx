import type { CSSProperties } from 'react'
import { cn, formatDate } from '../../lib/utils'
import { QrCode } from '../ui/qr'
import { ShieldMark } from './Logo'
import { WorkerPortrait } from './WorkerPortrait'

export interface IdCardData {
  name: string
  code: string
  role: string
  contractor: string
  project: string
  bloodGroup?: string
  validUntil?: string
  issued?: string
  idNumber?: string
  phone?: string
  emergency?: string
  photoUrl?: string
  status?: string
  site?: string
  nationality?: string
}

const ACCENT = '#8DB9F0'
const OBSIDIAN = '#0B111C'
const CARD_FONT = '"Manrope Variable", "Segoe UI", system-ui, sans-serif'
const DISPLAY_FONT = '"Space Grotesk Variable", "Manrope Variable", "Segoe UI", sans-serif'
const MONO_FONT = '"JetBrains Mono Variable", ui-monospace, Consolas, monospace'

export function qrPayload(code: string): string {
  return `SENTRAVA:WORKER:${code}`
}

export function IdCardFront({ data, className, style }: { data: IdCardData; className?: string; style?: CSSProperties }) {
  const active = !data.status || !/(pending|draft|suspended|rejected)/i.test(data.status)
  return (
    <div
      className={cn('id-card-front relative isolate flex aspect-[1.586/1] w-full flex-col overflow-hidden rounded-[20px] text-white', className)}
      style={{ background: 'linear-gradient(138deg, #17243A 0%, #0E1624 46%, #090E17 100%)', boxShadow: '0 26px 55px -28px rgba(0,0,0,.75), 0 0 0 1px rgba(255,255,255,.06)', fontFamily: CARD_FONT, ...style }}
      aria-label={`SENTRAVA digital ID card for ${data.name}`}
    >
      {/* texture layers */}
      <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px)', backgroundSize: '26px 26px' }} />
      <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full" style={{ background: 'radial-gradient(circle, rgba(141,185,240,.30), transparent 64%)' }} />
      <div className="pointer-events-none absolute -bottom-24 -left-10 size-56 rounded-full" style={{ background: 'radial-gradient(circle, rgba(67,139,216,.22), transparent 66%)' }} />
      <ShieldMark size={220} className="pointer-events-none absolute -bottom-14 -right-8 opacity-[0.055]" />

      {/* powder-blue brand edge */}
      <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: `linear-gradient(90deg, ${ACCENT}, #F5B69E 35%, rgba(141,185,240,0) 92%)` }} />

      {/* Header */}
      <div className="relative flex items-center justify-between px-[5.2%] pb-[1.5%] pt-[4.4%]">
        <div className="flex items-center gap-[2.6%]">
          <ShieldMark size={30} />
          <div className="leading-none">
            <div style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, letterSpacing: '0.22em', fontSize: 15 }}>SENTRA<span style={{ color: ACCENT }}>VA</span></div>
            <div style={{ fontSize: 6.4, letterSpacing: '0.24em', color: '#93A2B8', fontWeight: 700, marginTop: 4 }}>WORKFORCE DIGITAL IDENTITY</div>
          </div>
        </div>
        <div className="text-right leading-none">
          <div style={{ fontSize: 6.5, letterSpacing: '0.18em', color: '#8FA0B8', fontWeight: 700 }}>PROJECT ACCESS</div>
          <div style={{ fontFamily: DISPLAY_FONT, fontSize: 11, fontWeight: 700, color: ACCENT, marginTop: 4, letterSpacing: '0.04em' }}>{data.site || 'SITE CREDENTIAL'}</div>
        </div>
      </div>

      {/* Body */}
      <div className="relative flex min-h-0 flex-1 gap-[4%] px-[5.2%] pb-[2%] pt-[2.2%]">
        {/* Portrait */}
        <div className="relative w-[26%] shrink-0 self-stretch">
          <div className="h-full w-full overflow-hidden rounded-[12px] border border-white/15 bg-[#16243A] shadow-[inset_0_0_0_2px_rgba(255,255,255,.05)]">
            <WorkerPortrait name={data.name} code={data.code} photoUrl={data.photoUrl} rounded="lg" className="h-full w-full rounded-none" />
          </div>
          <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-[3px] text-[6.5px] font-extrabold uppercase tracking-[0.12em]" style={{ background: active ? '#1C7F62' : '#A85A39', color: '#fff', boxShadow: '0 4px 10px rgba(0,0,0,.4)' }}>
            {active ? '● Verified active' : `● ${data.status}`}
          </div>
        </div>

        {/* Details */}
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <div style={{ fontSize: 7, letterSpacing: '0.2em', color: '#9AA9BF', fontWeight: 800 }}>AUTHORISED WORKER</div>
          <div className="mt-[1%] truncate" style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 24, lineHeight: 1.05, letterSpacing: '-0.02em', color: '#FDFEFF' }}>{data.name}</div>
          <div className="mt-[1.6%] flex items-center gap-2">
            <span className="rounded-md px-1.5 py-[3px] text-[8px] font-extrabold uppercase tracking-[0.08em]" style={{ background: 'rgba(141,185,240,.16)', color: ACCENT, border: '1px solid rgba(141,185,240,.32)' }}>{data.role || 'General worker'}</span>
            {data.bloodGroup && <span className="rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-[3px] text-[8px] font-bold text-[#D3DCE9]">Blood {data.bloodGroup}</span>}
          </div>
          <div className="mt-[3.2%] grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-[5px] text-[9.2px] leading-none">
            <span style={{ color: '#8494AC', fontWeight: 700, letterSpacing: '0.08em', fontSize: 6.8, textTransform: 'uppercase', alignSelf: 'center' }}>ID No.</span>
            <span style={{ fontFamily: MONO_FONT, fontWeight: 700, color: '#F4F7FB', letterSpacing: '0.02em' }}>{data.code}</span>
            <span style={{ color: '#8494AC', fontWeight: 700, letterSpacing: '0.08em', fontSize: 6.8, textTransform: 'uppercase', alignSelf: 'center' }}>Employer</span>
            <span className="truncate" style={{ fontWeight: 600, color: '#DCE4EF' }}>{data.contractor}</span>
            <span style={{ color: '#8494AC', fontWeight: 700, letterSpacing: '0.08em', fontSize: 6.8, textTransform: 'uppercase', alignSelf: 'center' }}>Valid till</span>
            <span style={{ fontWeight: 700, color: ACCENT }}>{formatDate(data.validUntil) || 'On project exit'}</span>
          </div>
        </div>

        {/* QR column */}
        <div className="flex w-[21%] shrink-0 flex-col items-center justify-center gap-[5px]">
          <div className="rounded-[12px] border border-white/15 bg-white p-[5px] shadow-[0_8px_18px_-8px_rgba(0,0,0,.5)]">
            <QrCode value={qrPayload(data.code)} size={74} label={`QR gate credential for ${data.code}`} className="rounded-md p-0" />
          </div>
          <div className="text-center leading-none">
            <div style={{ fontSize: 6, letterSpacing: '0.16em', color: '#8FA0B8', fontWeight: 800 }}>SCAN AT GATE</div>
            <div style={{ fontFamily: MONO_FONT, fontSize: 6.4, color: '#C9D4E3', marginTop: 2 }}>{data.code.replace(/^WRK-/, 'W-')}</div>
          </div>
        </div>
      </div>

      {/* Footer strip */}
      <div className="relative flex items-center justify-between border-t border-white/10 px-[5.2%] py-[2.3%] text-[6.3px] font-bold uppercase tracking-[0.16em]" style={{ background: 'rgba(0,0,0,.28)', color: '#8394AC' }}>
        <span style={{ color: ACCENT }}>{data.project}</span>
        <span>Your Site · Your Team · Your Intelligence</span>
        <span style={{ fontFamily: MONO_FONT, letterSpacing: '0.06em', color: '#9FB0C6' }}>ISS {formatDate(data.issued)}</span>
      </div>
    </div>
  )
}

export function IdCardBack({ data, className, style }: { data: IdCardData; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={cn('relative flex aspect-[1.586/1] w-full flex-col overflow-hidden rounded-[20px] text-white', className)}
      style={{ background: 'linear-gradient(150deg, #16233A 0%, #0C131F 52%, #090E17 100%)', boxShadow: '0 26px 55px -28px rgba(0,0,0,.75), 0 0 0 1px rgba(255,255,255,.06)', fontFamily: CARD_FONT, ...style }}
      aria-label={`Reverse of SENTRAVA ID card for ${data.name}`}
    >
      <div className="mt-[6%] h-[13%] w-full" style={{ background: 'linear-gradient(90deg, #05080d, #121b29 50%, #05080d)' }} />
      <div className="relative flex flex-1 flex-col px-[5.5%] pb-[2.5%] pt-[4.5%]">
        <div className="flex items-start justify-between gap-3">
          <div style={{ width: '61%' }}>
            <div style={{ fontFamily: DISPLAY_FONT, fontSize: 10, fontWeight: 700, letterSpacing: '0.04em', color: ACCENT }}>Conditions of site access</div>
            <ul className="mt-1.5 space-y-[4px] pl-0 text-[7.4px] leading-[1.45]" style={{ color: '#B7C3D4', listStyle: 'none' }}>
              <li>• This card remains the property of SENTRAVA and must be worn visibly inside site boundaries.</li>
              <li>• Access is granted only for the project, trade and validity shown on the front of this card.</li>
              <li>• Site induction, PPE and permit controls apply at all times. Report loss immediately to the gate operator.</li>
              <li>• Present this card or its QR code at the gate for entry and exit recording.</li>
            </ul>
          </div>
          <div className="flex flex-col items-center rounded-[12px] border border-white/12 bg-white p-[5px]">
            <QrCode value={qrPayload(data.code)} size={66} label={`Secondary QR for ${data.code}`} className="rounded-md p-0" />
            <span className="mt-1 font-mono text-[6px] font-bold text-[#0B111C]">{data.code}</span>
          </div>
        </div>

        <div className="mt-auto grid grid-cols-3 gap-2 border-t border-white/10 pt-2">
          <div>
            <div style={{ fontSize: 6, letterSpacing: '0.16em', color: '#7F90A8', fontWeight: 800 }}>EMERGENCY</div>
            <div style={{ fontSize: 7.8, fontWeight: 700, color: '#E5EBF4', marginTop: 2 }}>{data.emergency || 'Site control room · Ext. 100'}</div>
          </div>
          <div>
            <div style={{ fontSize: 6, letterSpacing: '0.16em', color: '#7F90A8', fontWeight: 800 }}>CONTACT</div>
            <div style={{ fontSize: 7.8, fontWeight: 700, color: '#E5EBF4', marginTop: 2, fontFamily: MONO_FONT }}>{data.phone || '+91 44 0000 0000'}</div>
          </div>
          <div>
            <div style={{ fontSize: 6, letterSpacing: '0.16em', color: '#7F90A8', fontWeight: 800 }}>IF FOUND</div>
            <div style={{ fontSize: 7.8, fontWeight: 700, color: '#E5EBF4', marginTop: 2 }}>Return to nearest SENTRAVA gate</div>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between text-[6px] font-bold uppercase tracking-[0.18em]" style={{ color: '#64748B' }}>
          <span>© 2026 SENTRAVA · Logesh Kannan</span>
          <span style={{ display: 'flex', gap: 2, alignItems: 'flex-end', height: 16 }} aria-hidden="true">
            {[3, 1, 2, 1, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 3, 1, 2, 1, 1, 3].map((width, index) => (
            <span key={index} style={{ width: width * 0.9, height: '100%', background: '#7C8CA4', opacity: 0.75, display: 'block' }} />
          ))}
          </span>
        </div>
      </div>
    </div>
  )
}

export function IdCardPair({ data, className }: { data: IdCardData; className?: string }) {
  return (
    <div className={cn('grid gap-4 lg:grid-cols-2', className)}>
      <IdCardFront data={data} />
      <IdCardBack data={data} />
    </div>
  )
}

export { OBSIDIAN, ACCENT }
