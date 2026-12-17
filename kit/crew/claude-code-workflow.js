export const meta = {
  name: 'elevate-crew',
  description: 'Elevate: intake, three blind concepts, storyboard, build, then review and creativity audit until 8 of 10 or three rounds',
  whenToUse: 'A user asked for a website, or for an existing tool to be improved, with the Elevate kit; args.request holds their words, args.kit and args.work are absolute paths',
  phases: [
    { title: 'Intake', detail: 'brief-extractor writes BRIEF.md; for an existing tool, a baseline maker records it as it is' },
    { title: 'Concepts', detail: 'three blind creative directors, then the synthesis' },
    { title: 'Build', detail: 'developer until its gate passes (check.py all for a site, tool.md T5 for a tool)' },
    { title: 'Audit', detail: 'fresh technical reviewer and creativity auditor each round' },
    { title: 'Rework', detail: 'rework developer from both verdicts; a fix-only pass when a high finding is left' },
  ],
}
// Elevate crew as a Claude Code Workflow script: intake, concepts, storyboard, build, audit loop.
// Run it with the Workflow tool (script = this file's text) and args, see crew/modes.md:
//   { request, kit, work, repo, url, context, auditorModel, developerModel, rounds, oneBrowser, fixMediums }
// oneBrowser: run every audit agent one at a time (a slow or shared machine). fixMediums (default true):
// after a passing round with medium findings open, one fix-only pass for them.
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
  kind: { type: 'string', enum: ['site', 'tool'] }, case: { type: 'string', enum: ['new', 'elevate', 'no-subject'] }, subject: { type: 'string' }, site_dir: { type: 'string' },
  served_live: { type: 'boolean' }, own_gates: { type: 'array', items: { type: 'string' } },
  language: { type: 'string' }, sector: { type: 'string' }, assumptions: { type: 'array', items: { type: 'string' } },
  preserve: { type: 'array', items: { type: 'string' } }, not_touched: { type: 'array', items: { type: 'string' } },
  seen_with_browser: { type: 'boolean' },
}, required: ['case', 'site_dir'] }
const REVIEW = { type: 'object', properties: {
  round: { type: ['number', 'string'] }, check_exit: { type: 'number' }, check_summary: { type: 'string' },
  regressions: { type: 'number' }, own_gates: { type: 'string' }, behaviour_diff: { type: 'string' }, rubric: { type: 'object' },
  findings: { type: 'array', items: { type: 'object', properties: {
    severity: { type: 'string', enum: ['high', 'medium', 'low'] }, where: { type: 'string' }, what: { type: 'string' },
    repro: { type: 'string' }, fix: { type: 'string' }, pre_existing: { type: 'boolean' } }, required: ['severity', 'where', 'what'] } },
  not_checked: { type: 'array', items: { type: 'string' } },
}, required: ['round', 'findings'] }
const CREATIVE = { type: 'object', properties: {
  round: { type: 'number' }, score: { type: 'number' }, frames_looked_at: { type: 'number' }, one_line: { type: 'string' },
  frames_required: { type: 'number' }, driven_steps: { type: 'number' },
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
const TOOL = brief.kind === 'tool'
const KIND = TOOL ? `tool (BRIEF.md says Kind: tool: read ${KIT}/crew/tool.md, the section your role file names)` : 'site'
// {GATE}: the check each role runs (crew/README.md). check.py all on a tool's folder runs the story checks and can never pass.
const GATE = (film) => TOOL ? `the commands of ${KIT}/crew/tool.md T5 on the working copy, every data set${film ? ' (the film commands only, as T7 lists them)' : ''}; never check.py all`
  : film ? `python3 ${KIT}/tools/check.py film ${SITE} --out <folder>, again with --opening and with --dark` : `python3 ${KIT}/tools/check.py all ${SITE} --out <folder>, until it exits 0`
// A tool's pre-existing high (the before copy has it too) does not hold the loop (tool.md T6).
const highs = (rv) => rv.findings.filter((f) => f.severity === 'high' && !(TOOL && f.pre_existing)).length
log(`Brief: ${brief.kind || 'site'}, ${brief.case}, ${brief.subject || ''} -> ${SITE}`)
if (TOOL && brief.case === 'elevate') {
  await agent(head('baseline maker') + `\nYour instructions are the prompt template "baseline" in ${KIT}/crew/tool.md, section T2. Read that file and follow the template exactly, with these values: {USER_REQUEST} = ${REQ}; {KIT} = ${KIT}; {WORK} = ${WORK}; {SITE} = ${SITE}.`,
    { label: 'baseline', phase: 'Intake', ...DEV })
}

phase('Concepts')
const ANGLES = TOOL ? [
  { id: 'A', name: 'the instrument', start: 'the real instrument of this trade: a gauge, a tape, a ledger, a tide table, a floor plan, a departures board' },
  { id: 'B', name: 'the shape of the data', start: 'what the data is when nobody draws it: a flow, a queue that drains, a cycle, a map, a tree, a pulse' },
  { id: 'C', name: 'the hand', start: 'the one gesture the operator makes fifty times a day, and what the page does in answer' },
] : [
  { id: 'A', name: "the subject's own world", start: 'its materials, tools, light and motion' },
  { id: 'B', name: 'the story', start: 'a journey in time or space: a day, a season, a making, a route' },
  { id: 'C', name: 'the performance', start: 'one moment the visitor causes: the pointer, the flood, the arrival' },
]
const concepts = await parallel(ANGLES.map((a) => () => agent(role('creative director, angle ' + a.id, 'creative-director.md', {
  ANGLE: a.id, ANGLE_NAME: a.name, ANGLE_START: a.start, KIND, NOTE: 'use the template "concept (one per angle)"',
}), { label: 'concept:' + a.id, phase: 'Concepts', ...CRE })))
log(`Concepts returned: ${concepts.filter(Boolean).length} of 3`)
const story = await agent(role('lead creative director', 'creative-director.md', {
  KIND, NOTE: 'use the template "synthesis and storyboard"',
}), { label: 'storyboard', phase: 'Concepts', ...CRE })

phase('Build')
const built = await agent(role('developer', 'developer.md', { SITE, KIND, GATE: GATE(false) }), { label: 'developer', phase: 'Build', ...DEV })

const rounds = []
for (let r = 1; r <= ROUNDS; r++) {
  const vals = { SITE, ROUND: String(r), KIND, GATE: GATE(false) }
  const reviewer = () => agent(role('independent technical reviewer, round ' + r, 'reviewer.md', vals),
    { label: 'reviewer:r' + r, phase: 'Audit', schema: REVIEW, ...DEV })
  const auditor = (n) => () => agent(role('independent creativity auditor, round ' + r, 'creativity-auditor.md', { ...vals, GATE: GATE(true) }),
    { label: 'creativity-auditor:r' + r + (n ? ':retry' : ''), phase: 'Audit', schema: CREATIVE, ...AUD })
  let review, creative
  if (A.oneBrowser) { review = await reviewer(); creative = await auditor(0)() } else { [review, creative] = await parallel([reviewer, auditor(0)]) }
  const isVoid = (c) => !c || !c.frames_looked_at || (c.frames_required && c.frames_looked_at < c.frames_required) || (TOOL && !c.driven_steps)
  if (isVoid(creative)) creative = await auditor(1)() // an audit that looked at nothing, or skipped required frames, is void
  const high = review ? highs(review) : null
  const medium = review ? review.findings.filter((f) => f.severity === 'medium').length : null
  const score = isVoid(creative) ? null : creative.score
  rounds.push({ round: r, score, high, medium, one_line: creative ? creative.one_line : null, check: review ? review.check_summary : null })
  log(`Round ${r}: creativity ${score === null ? 'void' : score + '/10'}, high findings ${high === null ? 'unknown' : high}`)
  if (score !== null && score >= 8 && high === 0) break
  if (r === ROUNDS) break
  phase('Rework')
  const note = score !== null && (TOOL ? (r === 1 && score < 6) : (r === 2 && score < 7))
    ? (TOOL ? 'Only if the creativity verdict names the concept as the problem: ' : '') + 'The concept is the problem. Rebuild the page around the runner-up concept at the end of STORYBOARD.md, keeping the content and what the verdicts list under keep.'
    : '(none)'
  await agent(role('rework developer, round ' + r, 'rework-developer.md', { ...vals, SCORE: String(score), CONCEPT_NOTE: note }),
    { label: 'rework:r' + r, phase: 'Rework', ...DEV })
}

// The fix-only pass: a high finding left open by the last round (or, optionally, open mediums after a
// passing round) is fixed with the smallest change, then confirmed by a fresh reviewer. No creativity
// audit follows; the score stays.
let fix = null
const last = rounds[rounds.length - 1]
const passing = !!last && last.score !== null && last.score >= 8 && last.high === 0
const level = last && last.high ? 'high' : (passing && last.medium && A.fixMediums !== false ? 'medium' : null)
if (level) {
  phase('Rework')
  await agent(role('rework developer, fix-only pass', 'rework-developer.md', { SITE, KIND, GATE: GATE(false), ROUND: String(last.round), SCORE: String(last.score),
    CONCEPT_NOTE: `FIX-ONLY PASS. Fix only the ${level} findings of ${WORK}/audit/review-r${last.round}.json, each with the smallest change. Apply no must_fix item, change no design, touch no file a finding does not name. Write ${WORK}/audit/rework-fix.md.` }),
    { label: 'rework:fix', phase: 'Rework', ...DEV })
  phase('Audit')
  const confirm = await agent(role('independent technical reviewer, confirmation pass', 'reviewer.md', { SITE, KIND, GATE: GATE(false), ROUND: 'fix' }) +
    ` This is the confirmation pass: check only the ${level} findings of review-r${last.round}.json and that nothing else moved (a tool: its own gates and the behaviour comparison), and rescore only the rubric lines those findings touched, copying the others.`,
    { label: 'reviewer:fix', phase: 'Audit', schema: REVIEW, ...DEV })
  fix = { level, high: confirm ? highs(confirm) : null }
  log(`Fix-only pass: high findings left ${fix.high === null ? 'unknown' : fix.high}`)
}
return {
  brief, site: SITE, work: WORK, storyboard: story, build: built, rounds, fix,
  passed: !!last && last.score !== null && last.score >= 8 && (fix ? fix.high === 0 : last.high === 0),
  next: `The lead writes ${WORK}/REPORT.md as in ${KIT}/crew/README.md, Stage 7, from these rounds and ${WORK}/audit/.`,
}
