export const questions = {
  parking: 'Đỗ xe qua đêm', sleeping: 'Ngủ trong xe', tent: 'Dựng lều qua đêm',
  road: 'Xe gầm thấp vào tận bãi', fee: 'Có thu phí'
} as const
export type CampKey = keyof typeof questions
export const campKeys = Object.keys(questions) as CampKey[]
export const answers = { unknown: 'Chưa rõ', yes: 'Có', ask: 'Xin phép', no: 'Không' }
export type CampAnswer = keyof typeof answers
export type CampReport = Record<CampKey, CampAnswer>
export const blankReport: CampReport = { parking:'unknown', sleeping:'unknown', tent:'unknown', road:'unknown', fee:'unknown' }
export type CampSummary = {
  votes: Record<CampKey, Record<Exclude<CampAnswer,'unknown'>, number>>
  reports: number
  updated: number
}
export type CampFacts = Record<string, CampSummary>
export function parseCamp(value: unknown): CampReport | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const input = value as Record<string, unknown>
  const report = { ...blankReport }
  if (Object.keys(input).some(k => !Object.hasOwn(questions, k))) return null
  for (const key of campKeys) {
    const v = input[key]
    if (typeof v !== 'string' || !Object.hasOwn(answers,v) ||
      (v === 'ask' && (key === 'road' || key === 'fee'))) return null
    report[key] = v as CampAnswer
  }
  return campKeys.some(k => report[k] !== 'unknown') ? report : null
}
export function campStatus(facts: CampSummary | undefined, key: CampKey) {
  const counts = facts?.votes[key]
  if (!counts || !(counts.yes || counts.no || counts.ask)) return 'Chưa xác minh'
  if (Number(!!counts.yes) + Number(!!counts.no) + Number(!!counts.ask) > 1) return 'Ý kiến khác nhau'
  if (counts.no) return 'Không · ' + counts.no
  if (counts.ask) return 'Cần xin phép · ' + counts.ask
  return 'Có · ' + counts.yes
}
export function supported(facts: CampSummary | undefined, key: CampKey) {
  const v = facts?.votes[key]
  return !!v && v.yes >= 2 && !v.no && !v.ask
}
