import React from 'react';
import { Composition } from 'remotion';
import { architectures } from '../lib/narration';
import { PreviewPlate } from './PreviewPlate';
import { previews } from './previews';
import { ShareCard } from './ShareCard';
import { SystemPlate } from './SystemPlate';

// 16:10 to match the existing cover slots; 8 s seamless loop at 30 fps.
export const PLATE = { width: 1280, height: 800, fps: 30, durationInFrames: 240 } as const;
export const SHARE = { width: 1200, height: 630, fps: 30, durationInFrames: 1 } as const;

/** Interface projects show their live preview; the rest show a system plate. */
const Cover: React.FC<{ slug: string }> = ({ slug }) => previews[slug] ? <PreviewPlate slug={slug}/> : <SystemPlate slug={slug}/>;

export const RemotionRoot: React.FC = () => <>
  {Object.keys(architectures).map(slug => <React.Fragment key={slug}>
    <Composition id={`plate-${slug}`} component={Cover} defaultProps={{ slug }} {...PLATE}/>
    <Composition id={`share-${slug}`} component={ShareCard} defaultProps={{ slug }} {...SHARE}/>
  </React.Fragment>)}
</>;
