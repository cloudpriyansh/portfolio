import {
  CalendarClock,
  Check,
  GitBranch,
  Headphones,
  ListFilter,
  LockKeyhole,
  MessageCircle,
  ShieldCheck,
  Truck,
  UsersRound,
} from 'lucide-react';
import type { WorkItem } from '@/lib/scenes';
import { truckOptions } from '../demos/apps/wrap-quote-agent/prices';
import './orb.css';

const pet = '/demos/sketchapaw/puppy-';
const bars = Array.from({ length: 31 }, (_, i) => 0.14 + Math.abs(Math.sin(i * 0.92) * Math.cos(i * 0.41)) * 0.85);
const graph = [-3, 2, 1, -1, 3, 4, -2, 3, 2, -4, 2, -3, -2, -3];
type Props = {
  item: WorkItem;
  step: number;
  alt?: boolean;
  seam?: number;
  approved?: boolean;
  choice?: number;
  intro?: number;
};
function Art({ item, step: s, alt: a, seam, approved, choice = 0, intro }: Props) {
  const final = s === 2;
  if (intro)
    return (
      <div className="deck intro">
        <strong>{intro}</strong>
        <span>projects</span>
      </div>
    );
  switch (item.id) {
    case 'voice-agent':
      return (
        <div className="deck voice">
          <div className="wave">
            {bars.map((v, i) => (
              <i
                key={i}
                style={{
                  height: '95%',
                  transform: 'scaleY(' + (s === 0 ? v : s === 1 ? (i % 5 === 0 ? 0.55 : 0.19) : v * 0.55) + ')',
                  transitionDelay: i * 9 + 'ms',
                }}
              />
            ))}
          </div>
          <b className="soundtime">{a ? 'Retry' : s === 0 ? 'Calling…' : '10 AM'}</b>
          <span className="mini">
            {a ? 'Callback queued' : ['Live call', 'Slot available', 'Booked · lead updated'][s]}
          </span>
        </div>
      );
    case 'sketchapaw':
      return (
        <div className="deck pet">
          <div className={'print' + (a ? ' oak' : '')}>
            <img src={pet + 'photo.webp'} alt="" />
            <img
              className="art"
              style={{ clipPath: 'inset(0 ' + (100 - (seam ?? (s ? 100 : 0))) + '% 0 0)' }}
              src={pet + 'pop-art.webp'}
              alt=""
            />
            {s > 0 && [0, 1, 2, 3].map((i) => <i key={i} />)}
          </div>
        </div>
      );
    case 'mychatpdf':
      return (
        <div className="deck document">
          <div className="page">
            <small>AGREEMENT</small>
            <b>Termination</b>
            <i />
            <div className="mark">
              <span>{!s ? 'Notice period?' : a ? 'Fees unknown' : '90 days’ written notice'}</span>
            </div>
            <i />
            <i />
            {s > 0 && <div className="tab">p. 4</div>}
          </div>
        </div>
      );
    case 'wrap-quote-agent':
      return (
        <div className="deck quote">
          <div className="receipt">
            <small>Northline Wraps</small>
            <b>Ford F-150</b>
            <span>{a ? 'Custom finish' : truckOptions[choice].label}</span>
            {s ? (
              <>
                <strong>{a ? 'Check' : '$' + truckOptions[choice].cost}</strong>
                <i />
                {final && <div className="paperseal">{a ? 'STAFF' : 'QUOTE'}</div>}
              </>
            ) : (
              <Truck />
            )}
          </div>
        </div>
      );
    case 'trading-engine':
      return (
        <div className="deck market">
          <div className="mini">Paper order</div>
          <div className="graph">
            {graph.map((v, i) => (
              <i
                key={i}
                style={{
                  height: Math.abs(v) * 14 + '%',
                  background: v > 0 ? '#b5eb9e' : '#ff9063',
                  transform: 'translateY(' + ([-2, -1, 0, 1, 2, 3, 3, 4, 5, 4, 3, 2, 1, 0][i] * -1.4 + 2) + 'cqw)',
                  animationDelay: i * 45 + 'ms',
                }}
              />
            ))}
          </div>
          <b>
            {s === 0
              ? 'Feed received'
              : a
                ? final
                  ? 'Paper fill ✓'
                  : 'Checks passed'
                : final
                  ? 'Blocked · low coverage'
                  : '81.2% · needs 95%'}
          </b>
        </div>
      );
    case 'zyberon':
      return (
        <div className="deck shop">
          <div>
            <img src="/demos/zyberon/tee-cut.webp" alt="" />
            {!a && <img src="/demos/zyberon/tee-sale-ad.webp" alt="" />}
          </div>
          <span className="mini">
            {a ? 'Limit reached' : ['Shopify catalog', 'Creative ready', 'Paused for review'][s]}
          </span>
        </div>
      );
    case 'growstack':
      return (
        <div className="deck query">
          <ListFilter />
          <span className="mini">ClickHouse</span>
          <div className="ticket">
            {s ? (
              <>
                <code>WHERE city =</code>
                <strong key={String(a)}>‘{a ? 'Mumbai' : 'Pune'}’</strong>
              </>
            ) : (
              <b>
                Find teams
                <br />
                in Pune
              </b>
            )}
          </div>
          {final && <b key={String(a)}>{a ? 'Orbit · Field' : 'North · Alto'}</b>}
        </div>
      );
    case 'urecruits':
      return (
        <div className="deck route">
          <GitBranch />
          <div className="branches">
            {[UsersRound, ListFilter, ShieldCheck, CalendarClock, Headphones].map((Icon, i) => (
              <Icon key={i} className={s && i === (a ? 4 : 3) ? 'lit' : ''} />
            ))}
          </div>
          <b>{a ? 'Guidance' : s ? 'Scheduling' : 'Book a call'}</b>
          <span className="mini">{a ? 'Read only' : final ? 'Confirm first' : 'Supervisor'}</span>
        </div>
      );
    case 'workforce-engine':
      return (
        <div className="deck gate">
          <div className="ticket">
            {approved || a ? <Check /> : <LockKeyhole />}
            <b>{a ? 'Balance' : approved ? 'Resumed' : 'Refund'}</b>
            <small>JOB 082</small>
          </div>
          <span className="mini">
            {a ? 'Read allowed' : approved ? 'Same context' : ['Request', 'State saved', 'Awaiting approval'][s]}
          </span>
        </div>
      );
    case 'hotel-social-n8n':
      return (
        <div className="deck drafts">
          <MessageCircle />
          <span className="mini">
            {a ? 'Spam rule' : approved ? 'Callback sent' : ['Guest DM', 'Slack review', 'Choose a reply'][s]}
          </span>
          <div>
            {(a
              ? ['Filtered']
              : approved
                ? ['Draft ' + (choice + 1) + ' sent']
                : s
                  ? ['Offer help', 'Ask for details', 'Escalate']
                  : ['Late check-in?']
            ).map((draft, i) => (
              <b key={draft} className={choice === i ? 'lit' : ''}>
                {draft}
              </b>
            ))}
          </div>
        </div>
      );
    case 'epulse-discovery':
      return (
        <div className="deck dates">
          <div data-distinct={a || undefined}>
            {['14', '15'].map((n, i) => (
              <div key={n} className="ticket">
                <small>JUN</small>
                <b>{a ? n : 14}</b>
                <small>Expo</small>
              </div>
            ))}
          </div>
          <span className="mini">
            {a ? 'Two records' : final ? 'Merged · review' : s ? 'Dates match' : 'Two listings'}
          </span>
        </div>
      );
    case 'social-autonomous-n8n':
      return (
        <div className="deck route">
          <MessageCircle />
          <div className="branches">
            {['↩', '♡', '–', '↑', '×', '…'].map((c, i) => (
              <b className={s && i === (a ? 5 : 0) ? 'lit' : ''} key={c}>
                {c}
              </b>
            ))}
          </div>
          <b>{a ? 'Stay silent' : s ? 'CRM reply' : 'New comment'}</b>
          <span className="mini">{final ? 'Decision logged' : 'Six routes'}</span>
        </div>
      );
    default:
      return (
        <div className="deck">
          <img width="78%" src={item.poster} alt="" />
        </div>
      );
  }
}
export function SceneArt(props: Props) {
  const room = props.item.id === 'sketchapaw' && props.step === 2 && !props.intro;
  return (
    <div aria-hidden="true" data-scene={props.step} className={room ? 'preview' : 'face'}>
      {room && <img className="room" src="/demos/sketchapaw/room-living-room-wall.webp" alt="" />}
      <Art {...props} />
      {room && <div className="sample">Room preview　 /　 Sample artwork</div>}
    </div>
  );
}
