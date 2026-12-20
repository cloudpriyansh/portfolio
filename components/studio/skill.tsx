'use client';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { cue } from './sound';

type Skill = { label: string; matches: { id: string; name: string }[] };
export function SkillList({
  skills,
  children,
  description,
}: {
  skills: Skill[];
  children: ReactNode[];
  description: string;
}) {
  const [which, pick] = useState(-1);
  const selected = skills[which];
  return (
    <div className="tech-proof">
      <div>
        {skills.map(({ label }, i) => (
          <button
            type="button"
            aria-pressed={i === which}
            key={label}
            onClick={() => {
              pick(which === i ? -1 : i);
              cue('tap');
            }}
          >
            {children[i]}
            {label}
          </button>
        ))}
      </div>
      <div role="status">
        {selected && (
          <section key={which}>
            {selected.matches.length ? (
              <>
                {selected.matches.map(({ name, id }, i) => (
                  <Link
                    prefetch={false}
                    href={
                      '/projects/' +
                      id +
                      '/' +
                      (selected.label === 'ClickHouse' && id === 'growstack' ? '?step=sql' : '')
                    }
                    key={id}
                    style={{ animationDelay: i * 45 + 'ms' }}
                  >
                    <img src={'/projects/plates/' + id + '-480.webp'} width={78} height={49} alt="" />
                    {name} ↗
                  </Link>
                ))}
              </>
            ) : (
              <p>
                {selected.label} · {description}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
