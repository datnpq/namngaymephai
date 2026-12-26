import { requireActiveUser } from './community.ts'
import { HttpError, type Env, type VerifiedUser } from './lib.ts'
import { campKeys, type CampReport, type CampFacts, type CampSummary } from '../src/community/camping.ts'

const day = 86400000
export async function readCamp(env: Env, site?: string, uid?: string) {
  const facts: CampFacts = {}
  const query = env.DB.prepare('SELECT site,parking,sleeping,tent,road,fee,updated_at FROM camp_reports WHERE updated_at>=?' +
    (site ? ' AND site=?' : ''))
  const cutoff = Date.now() - 180 * day
  const rows = await (site ? query.bind(cutoff,site) : query.bind(cutoff))
    .all<CampReport & { site:string; updated_at:number }>()
  for (const r of rows.results) {
    const fact = facts[r.site] ??= {
      votes: Object.fromEntries(campKeys.map(k => [k, {yes:0,no:0,ask:0}])) as CampSummary['votes'],
      reports: 0, updated: 0
    }
    fact.reports++
    fact.updated = Math.max(fact.updated, r.updated_at)
    for (const key of campKeys) {
      const v = r[key]
      if (v !== 'unknown') fact.votes[key][v]++
    }
  }
  const mine = uid && site ? await env.DB.prepare(
    'SELECT parking,sleeping,tent,road,fee FROM camp_reports WHERE site=? AND uid=?'
  ).bind(site,uid).first<CampReport>() : null
  return { facts, mine }
}

export async function saveCamp(env: Env, user: VerifiedUser, site:string, report: CampReport) {
  await requireActiveUser(env,user)
  const now = Date.now()
  const result = await env.DB.prepare(`INSERT INTO camp_reports(site,uid,parking,sleeping,tent,road,fee,updated_at)
    SELECT ?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM camp_reports WHERE uid=? AND updated_at>=? AND site<>?) < 10
    ON CONFLICT(site,uid) DO UPDATE SET parking=excluded.parking,sleeping=excluded.sleeping,
      tent=excluded.tent,road=excluded.road,fee=excluded.fee,updated_at=excluded.updated_at`)
    .bind(site,user.uid,report.parking,report.sleeping,report.tent,report.road,report.fee,now,user.uid,now-day,site).run()
  if (!result.meta.changes) throw new HttpError(429,'Mỗi ngày được góp tối đa 10 bãi.')
}
