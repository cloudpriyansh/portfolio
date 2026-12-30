'use client';

// A link that reaches Priyansh (mail or LinkedIn) and tells the visit report that it was used, and where it stands.
import type { ComponentProps } from 'react';
import { track, type Events } from './analytics/track';

export function ContactLink({ how, where, ...props }: ComponentProps<'a'> & Events['contact_clicked']) {
  const clicked = () => track('contact_clicked', { how, where });
  return <a {...props} onClick={clicked} onAuxClick={event => { if (event.button === 1) clicked(); /* the middle button opens a new tab */ }}/>;
}
