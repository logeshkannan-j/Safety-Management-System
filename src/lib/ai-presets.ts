export type AiLanguage = 'auto' | 'en' | 'ta' | 'tanglish'

export const aiLanguages: Array<{ value: AiLanguage; label: string; short: string }> = [
  { value: 'auto', label: 'Auto detect', short: 'Auto' },
  { value: 'en', label: 'English', short: 'EN' },
  { value: 'ta', label: 'தமிழ் · Tamil', short: 'தமிழ்' },
  { value: 'tanglish', label: 'Tanglish', short: 'Tanglish' },
]

export const savedPrompts: Array<{ label: string; prompt: string; category: string }> = [
  { label: 'Today’s safety briefing', prompt: 'Give me today’s safety briefing', category: 'Briefing' },
  { label: 'Permit status', prompt: 'Show permit status', category: 'Permits' },
  { label: 'Who is on site?', prompt: 'Who is on site?', category: 'Workforce' },
  { label: 'Open observations & NCR', prompt: 'Summarise open observations and NCRs', category: 'Actions' },
  { label: 'PPE stock check', prompt: 'Check PPE stock levels', category: 'Equipment' },
  { label: 'Draft a permit (Deck 4)', prompt: 'Draft a permit for hot work at Deck 4', category: 'Create' },
  { label: 'Log an observation', prompt: 'Create an observation: loose cable at Zone B laydown', category: 'Create' },
  { label: 'இன்றைய பாதுகாப்பு சுருக்கம்', prompt: 'இன்றைய பாதுகாப்பு சுருக்கத்தை கொடு', category: 'தமிழ்' },
]

export const aiCapabilities = [
  'Live project statistics and record lists',
  'Permit, NCR, observation, incident and PPE lookups',
  'Draft records with confirmation before saving',
  'English, Tamil and Tanglish replies',
  'Voice input and spoken replies in supported browsers',
  'Conversation memory stored per account and project',
]
