// uR Agent demo engine: deterministic and browser-only. It mirrors the source
// service's shape: a supervisor routes each request to one specialist (job,
// workflow, assessment, interview-scheduling, or the read-only assistant), and
// anything that changes records waits for a "yes" (BE confirmation.util.ts).
// All companies, people, jobs and counts are invented sample data.

export type Specialist = 'job' | 'workflow' | 'assessment' | 'interview-scheduling' | 'assistant';
export type Chip = { id: string; text: string };
export type Job = { id: string; title: string; status: 'Published' | 'Draft'; location: string; type: string; experience: string; openings: number; skills: string[]; applicants: number; fresh?: boolean };
export type Workflow = { id: string; title: string; status: 'Active' | 'Draft'; stages: string[]; fresh?: boolean };
export type Assessment = { id: string; title: string; status: 'Active' | 'Draft'; kind: string; minutes: number; fresh?: boolean };
export type Interview = { id: string; candidate: string; role: string; when: string; panel: string; fresh?: boolean };
export type Prescreen = { id: string; candidate: string; role: string; score: string; summary: string };
export type Records = { jobs: Job[]; workflows: Workflow[]; assessments: Assessment[]; interviews: Interview[]; prescreens: Prescreen[] };
export type Tab = 'jobs' | 'workflows' | 'assessment' | 'scheduler' | 'ai-prescreening';

export type Pending =
  | { kind: 'job'; job: Job }
  | { kind: 'interview'; interview: Interview }
  | { kind: 'assessment'; assessment: Assessment }
  | { kind: 'slot'; candidate: string; role: string };

export type Reply = { route: Specialist; text: string; chips: Chip[]; sources?: string[]; tab?: Tab; pending?: Pending | null; apply?: (records: Records) => Records; focus?: string; saved?: string };

export const GREETING = "Hi, I'm uR Agent, an AI assistant. I can make mistakes, so please check my work.";
export const TABS: { key: Tab; label: string }[] = [
  { key: 'jobs', label: 'Jobs' }, { key: 'workflows', label: 'Workflows' }, { key: 'assessment', label: 'Assessment' },
  { key: 'scheduler', label: 'Scheduler' }, { key: 'ai-prescreening', label: 'AI Pre-Screening' },
];
export const PLACEHOLDERS = ['Create a job...', 'Show all jobs...', 'Create an assessment...', 'Schedule an interview...', 'Show me jobs which are in Pune...', 'Provide details of the Java Developer hiring workflow...'];
export const ROUTE_LABEL: Record<Specialist, string> = { job: 'Job agent', workflow: 'Workflow agent', assessment: 'Assessment agent', 'interview-scheduling': 'Interview scheduling agent', assistant: 'Assistant · read-only' };

export const STARTERS: Chip[] = [
  { id: 'chip-pipeline', text: 'How many candidates are in my pipeline?' },
  { id: 'chip-create-job', text: 'Create a job' },
  { id: 'chip-schedule', text: 'Schedule an interview with Aarav Mehta' },
  { id: 'chip-workflow', text: 'Show the Java Developer hiring workflow' },
];

export const initialRecords = (): Records => ({
  jobs: [
    { id: 'j1', title: 'Senior Backend Engineer', status: 'Published', location: 'Pune, Maharashtra', type: 'Full-time', experience: '4 - 7', openings: 2, skills: ['Node.js', 'PostgreSQL', 'AWS'], applicants: 18 },
    { id: 'j2', title: 'Product Designer', status: 'Published', location: 'Remote', type: 'Contract', experience: '2 - 4', openings: 1, skills: ['Figma', 'Design systems'], applicants: 11 },
    { id: 'j3', title: 'Data Analyst', status: 'Draft', location: 'Ahmedabad, Gujarat', type: 'Full-time', experience: '1 - 3', openings: 3, skills: ['SQL', 'Python', 'Looker'], applicants: 0 },
  ],
  workflows: [
    { id: 'w1', title: 'Java Developer hiring workflow', status: 'Active', stages: ['Application review', 'Live coding assessment', 'Technical interview', 'Culture fit', 'Offer'] },
    { id: 'w2', title: 'Product Designer hiring workflow', status: 'Active', stages: ['Portfolio review', 'Design exercise', 'Team interview', 'Offer'] },
    { id: 'w3', title: 'Campus hiring 2027', status: 'Draft', stages: ['Aptitude test', 'Group discussion', 'HR interview'] },
  ],
  assessments: [
    { id: 'a1', title: 'React live coding task', status: 'Active', kind: 'Live task', minutes: 60 },
    { id: 'a2', title: 'System design take-home', status: 'Active', kind: 'Take-home', minutes: 90 },
    { id: 'a3', title: 'SQL fundamentals', status: 'Draft', kind: 'Multiple choice', minutes: 30 },
  ],
  interviews: [
    { id: 'i1', candidate: 'Sneha Kulkarni', role: 'Senior Backend Engineer', when: 'Mon, 10:00 AM', panel: 'Technical · 45 min' },
    { id: 'i2', candidate: 'Kabir Shah', role: 'Product Designer', when: 'Mon, 3:30 PM', panel: 'Portfolio review · 60 min' },
  ],
  prescreens: [
    { id: 'p1', candidate: 'Rohan Desai', role: 'Senior Backend Engineer', score: 'Strong match', summary: '6 years with Node.js services and PostgreSQL; led an AWS migration.' },
    { id: 'p2', candidate: 'Ananya Rao', role: 'Senior Backend Engineer', score: 'Good match', summary: 'Five years building Node.js APIs and tuning PostgreSQL; lighter on AWS.' },
    { id: 'p3', candidate: 'Meera Iyer', role: 'Product Designer', score: 'Review', summary: 'Strong portfolio; limited design-system ownership so far.' },
  ],
});

const id = () => Math.random().toString(36).slice(2, 8);
const title = (text: string) => text.replace(/\b\w/g, char => char.toUpperCase());
const YES = /^(yes|y|yeah|yep|sure|ok|okay|proceed|confirm|go ahead|save|create it|book it|do it)\b/i;
const NO = /^(no|nope|cancel|stop|don't|do not)\b/i;
export const SLOTS = ['Tue, 10:30 AM', 'Tue, 2:00 PM', 'Wed, 11:00 AM'];

const confirmText = (summary: string) => `${summary}\n\n**Please confirm** — reply **yes** to go ahead or **no** to cancel.`;
const confirmChips = (yes: string, extra?: Chip): Chip[] => [{ id: 'confirm-yes', text: yes }, ...(extra ? [extra] : []), { id: 'confirm-no', text: 'No, cancel' }];
const jobSummary = (job: Job) => `I've drafted this job:\n**${job.title}** · ${job.location} · ${job.type}\nExperience ${job.experience} years · ${job.openings} opening${job.openings === 1 ? '' : 's'}\nSkills: ${job.skills.join(', ')}`;

function draftJob(text: string): Job {
  const role = text.match(/(?:create|post|add|open)\s+(?:a|an|new)?\s*(.+?)\s+(?:job|role|position)/i)?.[1]
    ?? text.match(/(?:job|role) for (?:a|an)?\s*(.+?)(?:\s+in\s|,|$)/i)?.[1] ?? 'Frontend Engineer';
  const city = text.match(/\bin\s+([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)?)/)?.[1] ?? 'Bengaluru';
  const years = text.match(/(\d+)\s*(?:-|–|to)\s*(\d+)\s*(?:years|yrs)?/i);
  const openings = Number(text.match(/(\d+)\s+openings?/i)?.[1] ?? 1);
  const states: Record<string, string> = { Bengaluru: 'Karnataka', Pune: 'Maharashtra', Mumbai: 'Maharashtra', Ahmedabad: 'Gujarat', Hyderabad: 'Telangana', Chennai: 'Tamil Nadu', Delhi: 'Delhi' };
  const cleanRole = title(role.replace(/^(a|an|new)\s+/i, '').trim()).slice(0, 40) || 'Frontend Engineer';
  const skills = /front|react|ui/i.test(cleanRole) ? ['React', 'TypeScript', 'Next.js'] : /back|node|java/i.test(cleanRole) ? ['Node.js', 'PostgreSQL', 'Docker'] : /data|analyst/i.test(cleanRole) ? ['SQL', 'Python'] : ['Communication', 'Ownership'];
  return { id: `j${id()}`, title: cleanRole, status: 'Draft', location: states[city] ? `${city}, ${states[city]}` : city, type: 'Full-time', experience: years ? `${years[1]} - ${years[2]}` : '3 - 5', openings: Math.min(20, Math.max(1, openings)), skills, applicants: 0 };
}

/** One turn of the conversation: pure, so the UI can stream the result. */
export function respond(input: string, pending: Pending | null, records: Records): Reply {
  const text = input.trim();
  const lower = text.toLowerCase();

  if (pending && pending.kind !== 'slot' && YES.test(lower)) {
    if (pending.kind === 'job') {
      const job = { ...pending.job, fresh: true };
      return { route: 'job', text: `Done. **${job.title}** is saved as a draft job with ${job.openings} opening${job.openings === 1 ? '' : 's'}. You can publish it when it's ready.`, chips: [{ id: 'chip-publish', text: 'Show all jobs' }, { id: 'chip-assessment', text: 'Create an assessment for this role' }], sources: ['Jobs'], tab: 'jobs', pending: null, focus: job.id, saved: `${job.title} · Draft`,
        apply: records => ({ ...records, jobs: [job, ...records.jobs.map(item => ({ ...item, fresh: false }))] }) };
    }
    if (pending.kind === 'interview') {
      const interview = { ...pending.interview, fresh: true };
      return { route: 'interview-scheduling', text: `Booked. **${interview.candidate}** is scheduled for ${interview.when} (${interview.panel}). The invite goes out from the Scheduler.`, chips: [{ id: 'chip-pipeline', text: 'How many candidates are in my pipeline?' }], sources: ['Scheduler'], tab: 'scheduler', pending: null, focus: interview.id, saved: `${interview.candidate} · ${interview.when}`,
        apply: records => ({ ...records, interviews: [interview, ...records.interviews.map(item => ({ ...item, fresh: false }))] }) };
    }
    const assessment = { ...pending.assessment, fresh: true };
    return { route: 'assessment', text: `Created **${assessment.title}** as a draft assessment (${assessment.minutes} min).`, chips: [{ id: 'chip-pipeline', text: 'How many candidates are in my pipeline?' }], sources: ['Assessments'], tab: 'assessment', pending: null, focus: assessment.id, saved: `${assessment.title} · Draft`,
      apply: records => ({ ...records, assessments: [assessment, ...records.assessments.map(item => ({ ...item, fresh: false }))] }) };
  }
  if (pending && NO.test(lower)) return { route: pending.kind === 'job' ? 'job' : pending.kind === 'assessment' ? 'assessment' : 'interview-scheduling', text: 'Okay, cancelled. Nothing was changed.', chips: STARTERS.slice(0, 3), pending: null };

  if (pending?.kind === 'job') {
    const openings = lower.match(/openings?\s*(?:to)?\s*(\d+)/)?.[1] ?? lower.match(/(\d+)\s*openings?/)?.[1];
    if (openings) {
      const job = { ...pending.job, openings: Math.min(20, Math.max(1, Number(openings))) };
      return { route: 'job', text: confirmText(jobSummary(job)), chips: confirmChips('Yes, create it'), pending: { kind: 'job', job } };
    }
  }

  if (pending?.kind === 'slot') {
    const when = SLOTS.find(slot => lower.includes(slot.toLowerCase().split(',')[0].trim()) && lower.includes(slot.toLowerCase().split(', ')[1]));
    if (when) {
      const interview: Interview = { id: `i${id()}`, candidate: pending.candidate, role: pending.role, when, panel: 'Technical · 45 min' };
      return { route: 'interview-scheduling', text: confirmText(`I'll schedule **${interview.candidate}** for the ${interview.role} technical interview on **${when}** (45 min).`), chips: confirmChips('Yes, book it'), pending: { kind: 'interview', interview } };
    }
  }

  if (/\b(create|post|add|open|new)\b.*\b(job|role|position|engineer|developer|designer|analyst)\b/i.test(lower) && !/assessment|workflow/.test(lower)) {
    if (/^create a job$/i.test(text)) return { route: 'job', text: 'Sure. What role is it for? For example: "Create a Frontend Engineer job in Bengaluru, 3-5 years, 2 openings".', chips: [{ id: 'chip-frontend', text: 'Create a Frontend Engineer job in Bengaluru, 3-5 years, 2 openings' }], pending: null };
    const job = draftJob(text);
    return { route: 'job', text: confirmText(jobSummary(job)), chips: confirmChips('Yes, create it', { id: 'chip-openings', text: `Change openings to ${job.openings + 1}` }), pending: { kind: 'job', job } };
  }
  if (/schedul|interview/.test(lower)) {
    const name = text.match(/with\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/)?.[1] ?? 'Aarav Mehta';
    const role = records.jobs.find(job => lower.includes(job.title.toLowerCase()))?.title ?? 'Senior Backend Engineer';
    return { route: 'interview-scheduling', text: `**${name}** is in the ${role} pipeline. The panel is free at these times:`, chips: SLOTS.map((slot, index) => ({ id: `slot-${index}`, text: slot })), pending: { kind: 'slot', candidate: name, role }, tab: 'scheduler' };
  }
  if (/assessment|coding test|quiz/.test(lower)) {
    const assessment: Assessment = { id: `a${id()}`, title: /c\+\+/.test(lower) ? 'C++ live coding task' : /sql/.test(lower) ? 'SQL deep dive' : 'Frontend live coding task', status: 'Draft', kind: 'Live task', minutes: 60 };
    return { route: 'assessment', text: confirmText(`I'll create **${assessment.title}**: a ${assessment.minutes}-minute live task with an auto-graded test suite.`), chips: confirmChips('Yes, create it'), pending: { kind: 'assessment', assessment }, tab: 'assessment' };
  }
  if (/workflow/.test(lower)) {
    const workflow = records.workflows[0];
    return { route: 'workflow', text: `**${workflow.title}** has ${workflow.stages.length} stages:\n${workflow.stages.map((stage, index) => `${index + 1}. ${stage}`).join('\n')}`, chips: [{ id: 'chip-assessment', text: 'Create an assessment for this role' }], sources: ['Workflows'], tab: 'workflows', pending: null, focus: workflow.id };
  }
  if (/pipeline|how many|candidates|applicants/.test(lower)) {
    const total = records.jobs.reduce((sum, job) => sum + job.applicants, 0) + 19;
    return { route: 'assistant', text: `You have **${total} candidates** across ${records.jobs.length} jobs:\n• Screening: 21\n• Interview: ${11 + records.interviews.length}\n• Offer: 4\n• Hired: ${total - 36 - records.interviews.length}`, chips: [{ id: 'chip-schedule', text: 'Schedule an interview with Aarav Mehta' }, { id: 'chip-create-job', text: 'Create a job' }], sources: ['Jobs', 'Candidates'], pending: null };
  }
  if (/\b(show|list|find)\b.*\bjobs?\b|\bjobs? (in|at)\b/.test(lower)) {
    const city = records.jobs.map(job => job.location.split(',')[0].toLowerCase()).find(place => lower.includes(place));
    const matches = city ? records.jobs.filter(job => job.location.toLowerCase().startsWith(city)) : records.jobs;
    return { route: 'job', text: matches.length ? `Found **${matches.length} job${matches.length === 1 ? '' : 's'}**${city ? ` in ${title(city)}` : ''}:\n${matches.map(job => `• ${job.title} (${job.status})`).join('\n')}` : `No jobs in ${title(city ?? '')} yet.`, chips: [{ id: 'chip-create-job', text: 'Create a job' }], sources: ['Jobs'], tab: 'jobs', pending: null };
  }
  return { route: 'assistant', text: "I can help with jobs, hiring workflows, assessments and interview scheduling. Try one of these:", chips: STARTERS, pending };
}
