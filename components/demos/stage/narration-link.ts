'use client';

// Connects a narrated stage (lazy chunk) to its section on the page (first
// load): the section's "Watch with voice" button, chapter list and ?play=1 send
// requests in; the stage reports the chapter it is on. Kept tiny because the
// page bundle imports it.
import { createContext } from 'react';

/** Start (or restart) at `chapter`; `voice` turns the voice on. A new `key` repeats the same request. */
export type NarrationRequest = { chapter: number; voice: boolean; key: number };

export type NarrationLinkValue = {
  /** The project, for what the stage reports about a visit. */
  slug: string;
  request: NarrationRequest | null;
  /** The chapter being read, or -1 when nothing is (idle, finished, or the visitor took over). */
  onChapter: (chapter: number, finished?: boolean) => void;
  /** Where the finished walkthrough points next. */
  next?: { id: string; name: string };
  /** The chapters' lines, so the loading skeleton's caption bar is as tall as the stage's. */
  lines?: string[];
};

export const NarrationLink = createContext<NarrationLinkValue | null>(null);
