import { Search, BookOpen, PhoneCall } from 'lucide-react';
import styles from './laptop-workspace.module.css';

const apps = [
  { slug: 'growstack', name: 'Growstack', task: 'Search for leads', Icon: Search },
  { slug: 'mychatpdf', name: 'MyChatPDF', task: 'Ask a document', Icon: BookOpen },
  { slug: 'voice-agent', name: 'AI Voice Agent', task: 'Simulate a call', Icon: PhoneCall },
];

export default function Desktop() {
  return <div className={styles.apps}>{apps.map(({ slug, name, task, Icon }) =>
    <a key={slug} href={'/projects/' + slug + '/#interactive-workspace'}>
      <i><Icon size={28} aria-hidden="true"/></i><strong>{task}</strong><small>{name}</small>
    </a>)}</div>;
}
