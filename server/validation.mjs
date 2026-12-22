import { registerFor, registerModules, registerTypes, validateRegisterMeta } from './registers.mjs'

export const allowedModules = new Set([
  'Projects', 'Project Overview', 'Safety Management', 'Workforce', 'Security & Access',
  'Activities', 'Site Activities', 'Daily Progress Reports', 'Contractors',
  'Permit to Work', 'Risk Assessment', 'JSA / HIRA', 'Inspections', 'Observations',
  'NCR / CAPA', 'Incidents', 'Audits', 'PPE', 'Equipment', 'Lifting', 'Scaffolding',
  'Emergency Management', 'Environment', 'Gate Control', 'Gate Dashboard', 'Worker Entry / Exit',
  'Visitor Management', 'Vehicle Management', 'Material Gate Pass', 'Access Control',
  'Worker Registration', 'Identity Verification', 'Induction', 'Digital ID Cards',
  'Training', 'Attendance', 'DLR', 'Analytics', 'Reports', 'Predictive Risk',
  'Document Intelligence', 'WhatsApp Centre', 'Email Centre', 'Notifications', 'Communication',
  'Support Tickets', 'Organization Settings', 'User Permissions', 'Integrations',
  'Audit Logs', 'System Health', 'Biggie', 'Command Centre',
  ...registerModules,
])

export const allowedTypes = new Set([
  'project', 'permit', 'inspection', 'observation', 'incident', 'worker',
  'access', 'visitor', 'vehicle', 'material', 'activity', 'equipment', 'report',
  'risk_assessment', 'jsa', 'ncr', 'ppe', 'lifting', 'scaffolding', 'emergency',
  'environment', 'induction', 'training', 'attendance', 'dlr', 'contractor',
  'analytics', 'document', 'message', 'notification', 'ticket', 'setting',
  'audit', 'system', 'integration', 'idcard', 'audit_log', 'permission',
  ...registerTypes,
])

export const priorityLevels = new Set(['Low', 'Medium', 'High', 'Critical'])
export const severityLevels = new Set(['', 'Low', 'Medium', 'High', 'Critical'])

export function validateRecord(value, { partial = false } = {}) {
  const issues = []
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return ['Request body must be an object.']
  }
  const fullFields = ['module', 'type', 'name', 'code', 'owner', 'status', 'date', 'trade', 'location', 'severity', 'linkedRef', 'description', 'priority', 'meta']
  const partialFields = ['name', 'owner', 'trade', 'date', 'location', 'severity', 'linkedRef', 'description', 'priority', 'meta', 'code', 'module', 'type']
  const allowedFields = new Set(partial ? partialFields : fullFields)
  for (const field of Object.keys(value)) {
    if (!allowedFields.has(field)) issues.push(`${field} cannot be changed through this endpoint.`)
  }
  const fields = ['module', 'type', 'name', 'owner', 'status', 'date']
  for (const field of fields) {
    if (partial && value[field] === undefined) continue
    if (typeof value[field] !== 'string' || value[field].trim().length === 0) {
      issues.push(`${field} must be a non-empty string.`)
    }
  }
  if (partial) {
    if (value.code !== undefined && (typeof value.code !== 'string' || value.code.trim().length === 0)) {
      issues.push('code must be a non-empty string.')
    }
  } else if (value.code === undefined) {
    // References are assigned by the server for registers that have their own numbering sequence.
    const autoNumbered = typeof value.type === 'string' && value.type !== 'project' && Boolean(registerFor(value.type))
    if (!autoNumbered) issues.push('code must be a non-empty string.')
  } else if (typeof value.code !== 'string' || value.code.trim().length === 0) {
    issues.push('code must be a non-empty string.')
  }
  if (partial && value.status !== undefined) {
    issues.push('status must be changed through a workflow transition.')
  } else if (!partial && typeof value.type === 'string' && typeof value.status === 'string' && typeof value.module === 'string') {
    const initialStatusError = getInitialStatus(value.type, value.status)
    if (initialStatusError) issues.push(initialStatusError)
  }
  if (typeof value.module === 'string' && !allowedModules.has(value.module)) issues.push('module is not supported.')
  if (typeof value.type === 'string' && !allowedTypes.has(value.type)) issues.push('type is not supported.')
  if (typeof value.name === 'string' && value.name.trim().length > 140) issues.push('name must be 140 characters or fewer.')
  if (typeof value.code === 'string' && value.code.trim().length > 50) issues.push('code must be 50 characters or fewer.')
  if (typeof value.owner === 'string' && value.owner.trim().length > 100) issues.push('owner must be 100 characters or fewer.')
  if (value.trade !== undefined && (typeof value.trade !== 'string' || value.trade.trim().length > 80)) issues.push('trade must be a string of 80 characters or fewer.')
  if (value.location !== undefined && (typeof value.location !== 'string' || value.location.trim().length > 120)) issues.push('location must be a string of 120 characters or fewer.')
  if (value.description !== undefined && (typeof value.description !== 'string' || value.description.trim().length > 2000)) issues.push('description must be a string of 2000 characters or fewer.')
  if (value.priority !== undefined && (typeof value.priority !== 'string' || !priorityLevels.has(value.priority))) issues.push('priority must be one of Low, Medium, High or Critical.')
  if (value.severity !== undefined && (typeof value.severity !== 'string' || !severityLevels.has(value.severity))) issues.push('severity must be one of Low, Medium, High or Critical.')
  if (value.meta !== undefined && (!value.meta || typeof value.meta !== 'object' || Array.isArray(value.meta))) issues.push('meta must be an object.')
  else if (typeof value.type === 'string' && registerFor(value.type)) {
    issues.push(...validateRegisterMeta(value.type, value.meta, { partial }))
  }
  if (value.linkedRef !== undefined && (typeof value.linkedRef !== 'string' || value.linkedRef.trim().length > 50)) issues.push('linkedRef must be a string of 50 characters or fewer.')
  if (typeof value.date === 'string' && (
    !/^\d{4}-\d{2}-\d{2}$/.test(value.date)
    || Number.isNaN(Date.parse(`${value.date}T00:00:00.000Z`))
    || new Date(`${value.date}T00:00:00.000Z`).toISOString().slice(0, 10) !== value.date
  )) issues.push('date must be a valid calendar date in YYYY-MM-DD format.')
  return issues
}

function getInitialStatus(type, requestedStatus) {
  const initialStatuses = {
    project: 'Planning', worker: 'Draft', permit: 'Draft', observation: 'Open', incident: 'Open', access: 'Pending',
  }
  const required = initialStatuses[type]
  if (required && requestedStatus !== required) return `New ${type} records must start in ${required}.`
  return null
}
