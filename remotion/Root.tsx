import React from 'react';
import { Composition } from 'remotion';
import { architectures } from '../lib/narration';
import { SystemPlate } from './SystemPlate';

// 16:10 to match the existing cover slots; 8 s seamless loop at 30 fps.
export const PLATE = { width: 1280, height: 800, fps: 30, durationInFrames: 240 } as const;

export const RemotionRoot: React.FC = () => <>
  {Object.keys(architectures).map(slug =>
    <Composition key={slug} id={`plate-${slug}`} component={SystemPlate} defaultProps={{ slug }} {...PLATE}/>)}
</>;
