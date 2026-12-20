import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Play, X } from 'lucide-react';
import Link from 'next/link';
import { projects } from '@/lib/content';
import { homeTour, type TourStep } from '@/lib/narration';
import { previewNarration } from '@/lib/preview-narration';
import { groups, scenes, pad } from '@/lib/scenes';
import reel from '@/lib/reel.json';
import HomeTour from './home-tour';
import { silence } from '../studio/sound';
import './tour-menu.css';

const paths: Record<string, string[]> = {
  Agents: ['urecruits', 'workforce-engine', 'voice-agent'],
  Data: ['growstack', 'mychatpdf', 'epulse-discovery'],
  Commerce: ['zyberon', 'sketchapaw', 'wrap-quote-agent'],
  Workflows: ['hotel-social-n8n', 'social-autonomous-n8n', 'trading-engine'],
  'Full-stack': ['zyberon', 'urecruits', 'mychatpdf'],
  Architecture: ['growstack', 'workforce-engine', 'trading-engine'],
};
function route(group: string): TourStep[] {
  return paths[group].map((slug, i) => {
    const turn = group === 'Architecture' ? [2, 2, 3][i] : 0;
    return {
      id: 'guide-' + slug,
      project: slug,
      cast: 'walkthrough',
      turn,
      sheet: group,
      title: projects.find((p) => p.id === slug)!.name,
      text: previewNarration[slug][turn].text,
      target: '#work-stage',
    };
  });
}

export default function TourMenu({ close, minutes }: { close: () => void; minutes: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [tour, set] = useState<TourStep[] | null>(null);
  const [film, show] = useState(false);
  const [index, cut] = useState(0);
  const [error, failed] = useState(false);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    silence();
    const hide = () => {
      if (document.hidden) player.current?.pause();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      node.close();
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  const current = String(reel[index][0]);
  const play = (steps: TourStep[]) => {
    dialog.current?.close();
    dispatchEvent(new Event('portfolio:tour-start'));
    set(steps);
  };
  if (tour) return <HomeTour steps={tour} onClose={close} />;
  return (
    <dialog
      className="tour-menu"
      ref={dialog}
      aria-label="Play highlights"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <article>
        <header>
          <span className="eyebrow">PRIYANSH BUILDS　 /　 {film ? 'SHOWREEL' : 'GUIDED TOURS'}</span>
          <button onClick={close} aria-label="Close highlights">
            <X size={20} />
          </button>
        </header>
        {film ? (
          <div className="reel">
            {error ? (
              <p>Video unavailable. Choose a project below.</p>
            ) : (
              <video
                src="/projects/highlights.mp4"
                autoPlay
                muted
                playsInline
                controls
                ref={player}
                onError={() => failed(true)}
                onTimeUpdate={(e) => cut(Math.min(reel.length - 1, Math.floor(e.currentTarget.currentTime / 2)))}
              />
            )}
            <section>
              <span>
                {pad(index + 1)} / {reel.length}
              </span>
              <strong>{projects.find((p) => p.id === current)?.name}</strong>
              <Link href={'/projects/' + current + '/'}>
                Open project <ArrowUpRight size={15} />
              </Link>
            </section>
            <p>{scenes[current].result}</p>
            <footer>
              <button
                onClick={() => {
                  show(false);
                  cut(0);
                }}
              >
                All tours
              </button>
              <button
                onClick={() => {
                  const n = (index + 1) % reel.length;
                  cut(n);
                  if (player.current) player.current.currentTime = n * 2;
                }}
              >
                Skip project →
              </button>
            </footer>
          </div>
        ) : (
          <>
            <h2>
              See it <span className="serif">in action.</span>
            </h2>
            <button className="reel-poster" onClick={() => show(true)}>
              <Play size={28} fill="currentColor" />
              Play highlights　·　24 sec
            </button>
            <button className="tour-choice" onClick={() => play(homeTour)}>
              Play my portfolio <span>{minutes} min · Narrated ↗</span>
            </button>
            <p>Or take a shorter tour by interest</p>
            <div className="tour-paths">
              {[...groups, 'Full-stack', 'Architecture'].map((g) => (
                <button key={g} onClick={() => play(route(g))}>
                  {g}
                  <ArrowUpRight size={15} />
                </button>
              ))}
            </div>
          </>
        )}
      </article>
    </dialog>
  );
}
