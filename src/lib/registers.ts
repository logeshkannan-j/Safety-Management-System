import catalog from '../../shared/registers.json'

export type RegisterFieldType = 'text' | 'number' | 'select' | 'date' | 'textarea'

export interface RegisterFieldDef {
  key: string
  label: string
  type: RegisterFieldType
  required?: boolean
  options?: string[]
  placeholder?: string
  wide?: boolean
}

export type DepartmentId = 'safety' | 'hr' | 'engineering' | 'mep' | 'quality' | 'administration' | 'security' | 'procurement' | 'operations' | 'intelligence' | 'communication'

export interface RegisterDefinition {
  label: string
  module: string
  department: DepartmentId
  prefix: string
  initialStatus: string
  dateLabel: string
  nameLabel: string
  ownerLabel: string
  fields: RegisterFieldDef[]
  nav?: boolean
}

const registers = (catalog as { registers: Record<string, RegisterDefinition> }).registers

export const registerCatalog = registers
export const registerTypes = Object.keys(registers)

export function registerDefinition(type: string): RegisterDefinition | null {
  return registers[type] ?? null
}

export function registerFieldsForType(type: string): RegisterFieldDef[] {
  return registers[type]?.fields ?? []
}

export const departmentLabels: Record<string, string> = {
  safety: 'Safety', hr: 'HR', engineering: 'Engineering', mep: 'MEP', quality: 'Quality',
  administration: 'Administration', security: 'Security', procurement: 'Procurement',
}
