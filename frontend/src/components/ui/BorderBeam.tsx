import React from 'react';
import { cn } from '../../lib/utils';

export interface BorderBeamProps {
  className?: string;
  size?: number;
  duration?: number;
  borderWidth?: number;
  anchor?: number;
  colorFrom?: string;
  colorTo?: string;
  delay?: number;
  hoverOnly?: boolean;
}

/**
 * BorderBeam component from 21st.dev
 * An animated beam of light that travels along the border of its container.
 */
export const BorderBeam: React.FC<BorderBeamProps> = ({
  className,
  size = 200,
  duration = 12,
  anchor = 90,
  borderWidth = 1.5,
  colorFrom = '#0066ff',
  colorTo = '#00e5ff',
  delay = 0,
  hoverOnly = true,
}) => {
  return (
    <>
      <div
        style={
          {
            '--size': size,
            '--duration': duration,
            '--anchor': anchor,
            '--border-width': borderWidth,
            '--color-from': colorFrom,
            '--color-to': colorTo,
            '--delay': `-${delay}s`,
            mask: 'linear-gradient(transparent, transparent), linear-gradient(white, white)',
            WebkitMask: 'linear-gradient(transparent, transparent), linear-gradient(white, white)',
            maskClip: 'padding-box, border-box',
            WebkitMaskClip: 'padding-box, border-box',
            maskComposite: 'intersect',
            WebkitMaskComposite: 'destination-in',
          } as React.CSSProperties
        }
        className={cn(
          'pointer-events-none absolute inset-0 rounded-[inherit] [border:calc(var(--border-width)*1px)_solid_transparent]',
          hoverOnly && 'border-beam-hover',
          'after:absolute after:aspect-square after:w-[calc(var(--size)*1px)] after:animate-border-beam after:[animation-delay:var(--delay)] after:[background:linear-gradient(to_left,var(--color-from),var(--color-to),transparent)] after:[offset-anchor:calc(var(--anchor)*1%)_50%] after:[offset-path:rect(0_auto_auto_0_round_calc(var(--size)*1px))]',
          className
        )}
      />
      <style>{`
        @keyframes border-beam {
          100% {
            offset-distance: 100%;
          }
        }
        .border-beam-hover {
          opacity: 0;
          transition: opacity 0.3s ease-in-out;
        }
        .border-beam-hover::after {
          animation-play-state: paused !important;
        }
        .group:hover .border-beam-hover,
        :hover > .border-beam-hover {
          opacity: 1;
        }
        .group:hover .border-beam-hover::after,
        :hover > .border-beam-hover::after {
          animation-play-state: running !important;
        }
      `}</style>
    </>
  );
};

export default BorderBeam;
