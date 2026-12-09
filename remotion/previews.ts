// Cover plates for the projects whose interface is the story. Each one shows a
// frame of the project's own live preview (captured from the site, sample data)
// with one short callout. The frames live in public/projects/previews.
// Callouts describe what the frame shows; they make no claim the preview does not.

/** A region of the captured frame as fractions: [left, top, width, height]. */
export type Crop = [number, number, number, number];
/**
 * `focus` is the point of the frame to centre on (fractions of the frame) and `zoom`
 * how far to crop in; or `crop` names the region to fill the window with. `inset`
 * floats a second region of the same frame (the result) over the window.
 */
export type PreviewPlate = {
  image: string; callout: [string, string]; alt: string;
  focus?: [number, number]; zoom?: number; crop?: Crop; inset?: Crop;
  /** Label over the inset, the badge text, and frame points (fractions) to ring. */
  insetLabel?: string; badge?: string; rings?: [number, number][]; insetSide?: 'left' | 'right';
};

export const previews: Record<string, PreviewPlate> = {
  urecruits: {
    focus: [.36, .42], zoom: 1.3,
    image: 'projects/previews/urecruits.webp',
    callout: ['Confirms before', 'it changes anything.'],
    alt: 'The uR Agent workspace: the job agent drafts a Frontend Engineer role and asks the recruiter to confirm before saving it.',
  },
  zyberon: {
    focus: [.36, .38], zoom: 1.3,
    image: 'projects/previews/zyberon.webp',
    callout: ['Shopify products', 'to ad creative.'],
    alt: 'Zyberon’s AI Ad Maker shows a generated ad for a sample T-shirt, with its copy and a button to use it in a Meta campaign.',
  },
  'voice-agent': {
    focus: [.8, .42], zoom: 1.45,
    image: 'projects/previews/voice-agent.webp',
    callout: ['Handles the objection,', 'then books the call.'],
    alt: 'The voice agent’s sales dashboard during a live call: the AI handles an objection and checks calendar availability.',
  },
  mychatpdf: {
    focus: [.62, .34], zoom: 1.35,
    image: 'projects/previews/mychatpdf.webp',
    callout: ['Every answer', 'cites its page.'],
    alt: 'MyChatPDF answers a question about a contract’s notice period and highlights the cited clause on page 4.',
  },
  sketchapaw: {
    focus: [.72, .46], zoom: 1.25,
    image: 'projects/previews/sketchapaw.webp',
    callout: ['Pet photo to', 'framed portrait.'],
    alt: 'The SketchAPaw builder at the format step: a framed watercolor portrait of a golden retriever with size and frame options.',
  },
  'trading-engine': {
    focus: [.5, .35], zoom: 1.3,
    image: 'projects/previews/trading-engine.webp',
    callout: ['No order without', 'passing the gates.'],
    alt: 'The trading engine in paper replay: the execution gate checklist, a blocked entry that failed closed, and the signal log.',
  },
  // n8n projects: the real (sanitized) workflow canvas after a run, with the result it produced.
  'wrap-quote-agent': {
    crop: [.1, .17, .56, .56], inset: [.716, .53, .28, .33],
    insetLabel: 'The quote it sent', badge: 'n8n workflow · sample run', rings: [[.372, .338], [.493, .338]],
    image: 'projects/previews/wrap-quote-agent.webp',
    callout: ['Priced in code,', 'not by the model.'],
    alt: 'The Wrap Quote Agent’s n8n workflow after a run: Retrieve Knowledge, Filter Chunks, Get Tier Pricing, Compute Pricing and Assemble, with the $399 quote it sent.',
  },
  'hotel-social-n8n': {
    crop: [0, .07, .62, .66], inset: [.716, .26, .28, .48], insetSide: 'right',
    insetLabel: 'The Slack review card', badge: 'n8n workflow · sample run', rings: [[.337, .2]],
    image: 'projects/previews/hotel-social-n8n.webp',
    callout: ['Sensitive replies wait', 'for a Slack approval.'],
    alt: 'The Hotel Social Media Agent’s n8n workflow routing a guest message to Slack, with the review card offering three reply options.',
  },
  'social-autonomous-n8n': {
    crop: [0, .07, .7, .66], inset: [.716, .5, .28, .36],
    insetLabel: 'What it did', badge: 'n8n workflow · sample run', rings: [[.607, .55]],
    image: 'projects/previews/social-autonomous-n8n.webp',
    callout: ['Decides, acts,', 'and logs every message.'],
    alt: 'The Autonomous Social Inbox Agent’s n8n workflow writing CRM fields and liking a comment through the Meta Graph API, with the replies it sent.',
  },
};
