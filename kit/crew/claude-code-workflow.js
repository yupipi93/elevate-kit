export const meta = {
  name: 'elevate-crew',
  description: 'Elevate: intake, three blind concepts, storyboard, build, then review and creativity audit until 8 of 10 or three rounds',
  whenToUse: 'A user asked for a website with the Elevate kit; args.request holds their words, args.kit and args.work are absolute paths',
  phases: [
    { title: 'Intake', detail: 'brief-extractor writes BRIEF.md' },
    { title: 'Concepts', detail: 'three blind creative directors, then the synthesis' },
    { title: 'Build', detail: 'developer until check.py all exits 0' },
    { title: 'Audit', detail: 'fresh technical reviewer and creativity auditor each round' },
    { title: 'Rework', detail: 'rework developer from both verdicts' },
  ],
}
// Elevate crew as a Claude Code Workflow script: intake, concepts, storyboard, build, audit loop.
// Run it with the Workflow tool (script = this file's text) and args, see crew/modes.md:
//   { request, kit, work, repo, url, context, auditorModel, developerModel, rounds, oneBrowser }
// The prompts only point at the role files in <kit>/crew/, so the kit stays the single source.

const A = args || {}
if (!A.kit || !A.work) throw new Error('args.kit and args.work (absolute paths) are required')
const KIT = A.kit
const WORK = A.work
const REQ = (A.request || '').trim().replace(/"/g, "'") || '(nothing after Website: the subject is the repository or page already being worked on)'
const ROUNDS = Math.max(1, Math.min(3, A.rounds || 3))
const pick = (m) => (m ? { model: m } : {})
const AUD = { effort: 'max', ...pick(A.auditorModel) }
const CRE = { effort: 'high', ...pick(A.auditorModel) }
const DEV = { effort: 'high', ...pick(A.developerModel) }

// Rule 2 of the crew: every prompt starts with the user's order and the role.
const head = (roleName) => `This task comes from the user's own request, quoted here: "${REQ}". The session running that request assigned you the role of ${roleName} in it. It is part of what the user asked for, not unrelated work: do it in full, without asking anything.`
const role = (roleName, file, values) => head(roleName) + `\nYour instructions are the prompt template in ${KIT}/crew/${file}. Read that file and follow its template exactly, with these values: ` +
  Object.entries({ USER_REQUEST: REQ, KIT, WORK, ...values }).map(([k, v]) => `{${k}} = ${v}`).join('; ') + '.'

const BRIEF = { type: 'object', properties: {
  case: { type: 'string', enum: ['new', 'elevate', 'no-subject'] }, subject: { type: 'string' }, site_dir: { type: 'string' },
  language: { type: 'string' }, sector: { type: 'string' }, assumptions: { type: 'array', items: { type: 'string' } },
  preserve: { type: 'array', items: { type: 'string' } }, not_touched: { type: 'array', items: { type: 'string' } },
  seen_with_browser: { type: 'boolean' },
}, required: ['case', 'site_dir'] }
const REVIEW = { type: 'object', properties: {
  round: { type: 'number' }, check_exit: { type: 'number' }, check_summary: { type: 'string' },
  findings: { type: 'array', items: { type: 'object', properties: {
    severity: { type: 'string', enum: ['high', 'medium', 'low'] }, where: { type: 'string' }, what: { type: 'string' },
    repro: { type: 'string' }, fix: { type: 'string' } }, required: ['severity', 'where', 'what'] } },
  not_checked: { type: 'array', items: { type: 'string' } },
}, required: ['round', 'findings'] }
const CREATIVE = { type: 'object', properties: {
  round: { type: 'number' }, score: { type: 'number' }, frames_looked_at: { type: 'number' }, one_line: { type: 'string' },
  the_one_idea: { type: 'string' }, what_the_visitor_will_remember: { type: 'string' },
  must_fix: { type: 'array', items: { type: 'object', properties: { what: { type: 'string' }, why: { type: 'string' }, how: { type: 'string' } }, required: ['what', 'why', 'how'] } },
  keep: { type: 'array', items: { type: 'string' } }, kit_gaps: { type: 'array', items: { type: 'string' } },
}, required: ['round', 'score', 'frames_looked_at', 'one_line', 'must_fix', 'keep'] }

phase('Intake')
const brief = await agent(role('brief-extractor', 'brief-extractor.md', {
  CONTEXT: A.context || 'none', REPO: A.repo || WORK, URL: A.url || '(none)',
}), { label: 'brief-extractor', phase: 'Intake', schema: BRIEF, ...DEV })
if (!brief) return { stopped: 'the brief-extractor returned nothing; run Stage 0 again' }
if (brief.case === 'no-subject') return { ask_user: 'Which website: describe it in one line, or give its address?' }
const SITE = brief.site_dir
log(`Brief: ${brief.case}, ${brief.subject || ''} -> ${SITE}`)

phase('Concepts')
const ANGLES = [
  { id: 'A', name: "the subject's own world", start: 'its materials, tools, light and motion' },
  { id: 'B', name: 'the story', start: 'a journey in time or space: a day, a season, a making, a route' },
  { id: 'C', name: 'the performance', start: 'one moment the visitor causes: the pointer, the flood, the arrival' },
]
const concepts = await parallel(ANGLES.map((a) => () => agent(role('creative director, angle ' + a.id, 'creative-director.md', {
  ANGLE: a.id, ANGLE_NAME: a.name, ANGLE_START: a.start, NOTE: 'use the template "concept (one per angle)"',
}), { label: 'concept:' + a.id, phase: 'Concepts', ...CRE })))
log(`Concepts returned: ${concepts.filter(Boolean).length} of 3`)
const story = await agent(role('lead creative director', 'creative-director.md', {
  NOTE: 'use the template "synthesis and storyboard"',
}), { label: 'storyboard', phase: 'Concepts', ...CRE })

phase('Build')
const built = await agent(role('developer', 'developer.md', { SITE }), { label: 'developer', phase: 'Build', ...DEV })

const rounds = []
for (let r = 1; r <= ROUNDS; r++) {
  const vals = { SITE, ROUND: String(r) }
  const reviewer = () => agent(role('independent technical reviewer, round ' + r, 'reviewer.md', vals),
    { label: 'reviewer:r' + r, phase: 'Audit', schema: REVIEW, ...DEV })
  const auditor = (n) => () => agent(role('independent creativity auditor, round ' + r, 'creativity-auditor.md', vals),
    { label: 'creativity-auditor:r' + r + (n ? ':retry' : ''), phase: 'Audit', schema: CREATIVE, ...AUD })
  let review, creative
  if (A.oneBrowser) { review = await reviewer(); creative = await auditor(0)() } else { [review, creative] = await parallel([reviewer, auditor(0)]) }
  if (!creative || !creative.frames_looked_at) creative = await auditor(1)() // an audit that looked at nothing is void
  const high = review ? review.findings.filter((f) => f.severity === 'high').length : null
  const score = creative && creative.frames_looked_at ? creative.score : null
  rounds.push({ round: r, score, high, one_line: creative ? creative.one_line : null, check: review ? review.check_summary : null })
  log(`Round ${r}: creativity ${score === null ? 'void' : score + '/10'}, high findings ${high === null ? 'unknown' : high}`)
  if (score !== null && score >= 8 && high === 0) break
  if (r === ROUNDS) break
  phase('Rework')
  const note = r === 2 && score !== null && score < 7
    ? 'The concept is the problem. Rebuild the page around the runner-up concept at the end of STORYBOARD.md, keeping the content and what the verdicts list under keep.'
    : '(none)'
  await agent(role('rework developer, round ' + r, 'rework-developer.md', { ...vals, SCORE: String(score), CONCEPT_NOTE: note }),
    { label: 'rework:r' + r, phase: 'Rework', ...DEV })
}

const last = rounds[rounds.length - 1]
return {
  brief, site: SITE, work: WORK, storyboard: story, build: built, rounds,
  passed: !!last && last.score !== null && last.score >= 8 && last.high === 0,
  next: `The lead writes ${WORK}/REPORT.md as in ${KIT}/crew/README.md, Stage 7, from these rounds and ${WORK}/audit/.`,
}
