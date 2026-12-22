import { registerDefinition, registerFieldsForType } from './registers'

export interface MetaFieldDef {
  key: string
  label: string
  type: 'text' | 'number' | 'select' | 'date' | 'textarea'
  options?: string[]
  placeholder?: string
  wide?: boolean
  required?: boolean
}

export function metaFieldsForType(type: string): MetaFieldDef[] {
  return registerFieldsForType(type)
}

export interface RecordFormPolicy {
  /** Show the "Location on site" field. Only Permit to Work records capture a work location. */
  location: boolean
  /** Show the "Trade / discipline" field. Only Permit to Work records capture the work party trade. */
  trade: boolean
}

/**
 * Generic fields shown in the create / edit dialog are deliberately module-specific:
 * every register keeps its own small set of relevant fields instead of a shared long form.
 * Location on site and Trade / discipline belong to permits only.
 */
export function recordFormPolicy(type: string): RecordFormPolicy {
  const permit = type === 'permit'
  return { location: permit, trade: permit }
}

export function metaToFormValues(type: string, existing?: Record<string, unknown>): Record<string, string> {
  const values: Record<string, string> = {}
  for (const field of metaFieldsForType(type)) {
    const raw = existing?.[field.key]
    values[field.key] = raw === undefined || raw === null ? '' : String(raw)
  }
  return values
}

export function mergeMetaFromForm(type: string, values: Record<string, string>, existing?: Record<string, unknown>): Record<string, unknown> {
  const meta: Record<string, unknown> = { ...(existing ?? {}) }
  for (const field of metaFieldsForType(type)) {
    const raw = values[field.key]
    if (raw === undefined) continue
    const trimmed = raw.trim()
    if (!trimmed) { delete meta[field.key]; continue }
    if (field.type === 'number') {
      const numeric = Number(trimmed)
      meta[field.key] = Number.isFinite(numeric) ? numeric : trimmed
    } else {
      meta[field.key] = trimmed
    }
  }
  return meta
}

export function recordTypeLabel(type: string): string {
  const fromCatalog = registerDefinition(type)?.label
  if (fromCatalog) return fromCatalog
  const labels: Record<string, string> = {
    project: 'Project', permit: 'Work Permit', inspection: 'Safety Inspection', observation: 'Observation', incident: 'Incident', worker: 'Worker', access: 'Gate pass',
    visitor: 'Visitor', vehicle: 'Vehicle', material: 'Material gate pass', activity: 'Site activity', equipment: 'Equipment', report: 'Report', risk_assessment: 'Risk assessment',
    jsa: 'JSA / HIRA', ncr: 'NCR', ppe: 'PPE', lifting: 'Lifting plan', scaffolding: 'Scaffold', emergency: 'Emergency item', environment: 'Environment check',
    induction: 'Induction', training: 'Training', attendance: 'Attendance', dlr: 'Daily report', contractor: 'Contractor', document: 'Document', ticket: 'Support ticket',
    audit: 'Audit', integration: 'Integration', message: 'Message', notification: 'Notification', conversation: 'AI conversation', dlr_report: 'Daily progress report',
  }
  return labels[type] ?? type.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())
}
