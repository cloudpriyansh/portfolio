import Link from 'next/link';
import { AgentReplay } from './agent-replay';
import { projects } from '@/lib/content';

const workflows: Record<string, [string, string][]> = {
  growstack: [['Query', 'Find software firms in Bengaluru'], ['Filters', 'Software · Bengaluru'], ['Matches', 'Cedar Labs, Pine Data']],
  'voice-agent': [['Call', 'No answer'], ['Outcome', 'Callback needed'], ['Next action', 'Suggest a callback']],
  mychatpdf: [['Question', 'When is support open?'], ['Passage', 'Mon–Fri, 09:00–18:00 IST'], ['Source', 'Handbook · page 1']],
};

export function ExpertiseProjects() {
  return <section className="section container" aria-labelledby="engineering-work-title">
    <div className="section-heading"><div><div className="eyebrow">ENGINEERING IN PRACTICE</div><h2 id="engineering-work-title">AI engineering.<br/><span className="serif">From problem to product.</span></h2></div>
      <p className="section-lede">Priyansh Dobariya’s project case studies connect the technology to the problem, architecture, and business workflow it supports.</p></div>
    <div className="expertise-projects">{projects.map(project => <article key={project.id}>
      <h3><Link href={`/projects/${project.id}/`}>{project.name}</Link></h3>
      <p>{project.description}</p>
      {project.id === 'workforce-engine' && <AgentReplay/>}
      {workflows[project.id] && <ol className="workflow-strip" aria-label={project.name + ' sample workflow'}>
        {workflows[project.id].map(([label, value]) => <li key={label}><small>{label}</small>{value}</li>)}
      </ol>}
      <p className="expertise-stack"><strong>Built with: </strong>{project.technologies.join(', ')}.</p>
      <Link className="text-link" href={`/projects/${project.id}/`}>Explore architecture and benefits →</Link>
    </article>)}</div>
  </section>;
}
