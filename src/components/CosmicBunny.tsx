import React, { useState } from 'react';
import type { BunnyCharm, BunnyHat, BunnySeat } from '../types';

interface BunnyProps {
  className?: string;
  mood?: 'happy' | 'sleepy' | 'cheer' | 'blush';
  hat?: BunnyHat;
  charm?: BunnyCharm;
  seat?: BunnySeat;
  interactive?: boolean;
  label?: string;
  onPet?: () => void;
}

/**
 * Hand-crafted Violet Dusk cosmic bunny with unlockable hats, charms, seats,
 * and optional tap-to-hop / star-sparkle interactivity.
 */
export const CosmicBunny: React.FC<BunnyProps> = ({
  className = 'w-24 h-24',
  mood = 'happy',
  hat = 'bow',
  charm = 'star',
  seat = 'moon',
  interactive = false,
  label = 'Pet bunny',
  onPet,
}) => {
  const [hopping, setHopping] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [tempBlush, setTempBlush] = useState(false);

  const activeMood = tempBlush ? 'blush' : mood;

  const triggerHop = () => {
    setHopping(false);
    setBurstKey((k) => k + 1);
    setTempBlush(true);
    window.requestAnimationFrame(() => setHopping(true));
    window.setTimeout(() => setHopping(false), 480);
    window.setTimeout(() => setTempBlush(false), 1100);
    onPet?.();
  };

  const svgContent = (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`h-full w-full ${hopping ? 'animate-bunny-hop' : ''}`}
      aria-hidden="true"
    >
      {/* tiny drifting stars */}
      <path
        d="M19 28l2.2 5.2 5.2 2.2-5.2 2.2L19 42.8l-2.2-5.2-5.2-2.2 5.2-2.2L19 28z"
        fill="#F8F4E9"
      />
      <path
        d="M98 24l1.8 4.2 4.2 1.8-4.2 1.8L98 36l-1.8-4.2L92 30l4.2-1.8L98 24z"
        fill="#F6DBC0"
        opacity="0.95"
      />
      <circle cx="34" cy="18" r="2" fill="#F8F4E9" opacity="0.82" />
      <circle cx="104" cy="54" r="2" fill="#F6DBC0" opacity="0.85" />
      <circle cx="16" cy="70" r="1.6" fill="#F8F4E9" opacity="0.7" />

      {/* Back Seat / Backdrop */}
      {seat === 'aurora' && (
        <ellipse cx="60" cy="68" rx="46" ry="38" fill="#F6DBC0" opacity="0.22" />
      )}
      {seat === 'ring' && (
        <ellipse
          cx="60"
          cy="86"
          rx="48"
          ry="11"
          transform="rotate(-8 60 86)"
          stroke="#F6DBC0"
          strokeWidth="4.5"
          opacity="0.9"
        />
      )}
      {seat === 'cloud' && (
        <g fill="#F8F4E9" opacity="0.95">
          <circle cx="34" cy="91" r="14" />
          <circle cx="54" cy="94" r="16" />
          <circle cx="76" cy="93" r="15" />
          <circle cx="91" cy="89" r="11" />
        </g>
      )}
      {seat === 'moon' && (
        <path
          d="M89 75c-8.2 15.8-25 25.4-43 22.8-18.8-2.7-33-17.8-35-36.2 6.8 11.4 18.6 19.6 32.8 21.6 18.4 2.6 35.8-6.4 45.2-20.8.8 4.3.7 8.5 0 12.6z"
          fill="#F6DBC0"
          opacity="0.95"
        />
      )}

      {/* Halo behind ears */}
      {hat === 'halo' && (
        <ellipse
          cx="58"
          cy="14"
          rx="19"
          ry="5.5"
          stroke="#F6DBC0"
          strokeWidth="3.2"
        />
      )}

      {/* bunny ears */}
      <g transform="rotate(-14 48 36)">
        <ellipse cx="48" cy="36" rx="7.5" ry="19" fill="#F8F4E9" />
        <ellipse cx="48" cy="37" rx="3.4" ry="12" fill="#EBD4DF" />
      </g>
      <g transform="rotate(12 68 34)">
        <ellipse cx="68" cy="34" rx="7.5" ry="19" fill="#F8F4E9" />
        <ellipse cx="68" cy="35" rx="3.4" ry="12" fill="#F6DBC0" />
      </g>

      {/* body & tail */}
      <circle cx="80" cy="84" r="7" fill="#F8F4E9" opacity="0.96" />
      <ellipse cx="60" cy="80" rx="22" ry="16" fill="#F8F4E9" />

      {/* Scarf behind face */}
      {charm === 'scarf' && (
        <g>
          <path
            d="M42 71c9 7 25 7 34 0 2 3 2 7-1 9-10 6-22 6-32 0-2-2-2-6-1-9z"
            fill="#F6DBC0"
          />
          <rect x="64" y="75" width="8" height="14" rx="3.5" fill="#E8B894" />
        </g>
      )}

      {/* head */}
      <ellipse cx="58" cy="60" rx="21" ry="17" fill="#F8F4E9" />

      {/* Hats */}
      {hat === 'bow' && (
        <g transform="translate(65 39) rotate(14)">
          <ellipse cx="-6.5" cy="0" rx="6" ry="4.2" fill="#935073" />
          <ellipse cx="6.5" cy="0" rx="6" ry="4.2" fill="#935073" />
          <circle cx="0" cy="0" r="2.8" fill="#F6DBC0" />
        </g>
      )}
      {hat === 'sprout' && (
        <g transform="translate(58 43)">
          <path d="M0 1c0-5 1-8 1-10" stroke="#935073" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="-5" cy="-9" rx="5.5" ry="3.2" transform="rotate(-24 -5 -9)" fill="#F6DBC0" />
          <ellipse cx="5" cy="-9" rx="5.5" ry="3.2" transform="rotate(24 5 -9)" fill="#EBD4DF" />
        </g>
      )}
      {hat === 'beret' && (
        <g transform="translate(56 44) rotate(-8)">
          <ellipse cx="0" cy="0" rx="16" ry="6.5" fill="#935073" />
          <circle cx="0" cy="-7" r="2.4" fill="#F6DBC0" />
        </g>
      )}
      {hat === 'crown' && (
        <path
          d="M45 45l3-11 7 6 3-8 3 8 7-6 3 11z"
          fill="#F6DBC0"
          stroke="#935073"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}

      {/* cheeks */}
      <ellipse
        cx="46"
        cy="64"
        rx={activeMood === 'blush' ? 4.4 : 3.2}
        ry={activeMood === 'blush' ? 2.8 : 2.2}
        fill={activeMood === 'blush' ? '#D68FA9' : '#EBD4DF'}
      />
      <ellipse
        cx="70"
        cy="64"
        rx={activeMood === 'blush' ? 4.4 : 3.2}
        ry={activeMood === 'blush' ? 2.8 : 2.2}
        fill={activeMood === 'blush' ? '#D68FA9' : '#F6DBC0'}
      />

      {/* eyes */}
      {activeMood === 'sleepy' ? (
        <>
          <path d="M47 59c1.5 2 4.5 2 6 0" stroke="#2E1B32" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M63 59c1.5 2 4.5 2 6 0" stroke="#2E1B32" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : activeMood === 'blush' ? (
        <>
          <path d="M47 60c1.4-2.4 4.6-2.4 6 0" stroke="#2E1B32" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M63 60c1.4-2.4 4.6-2.4 6 0" stroke="#2E1B32" strokeWidth="2.3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="50" cy="59" r="2.6" fill="#2E1B32" />
          <circle cx="66" cy="59" r="2.6" fill="#2E1B32" />
          <circle cx="49.2" cy="58.2" r="0.9" fill="#F8F4E9" />
          <circle cx="65.2" cy="58.2" r="0.9" fill="#F8F4E9" />
        </>
      )}

      {/* tiny smile */}
      <path d="M55.5 63.2c1.2 1.8 3.8 1.8 5 0" stroke="#935073" strokeWidth="1.9" strokeLinecap="round" />

      {/* chest charm */}
      {charm === 'star' && (
        <path
          d="M60 76l2 4.6 4.6 2-4.6 2-2 4.6-2-4.6-4.6-2 4.6-2L60 76z"
          fill="#935073"
        />
      )}
      {charm === 'locket' && (
        <g>
          <path d="M53 74c3 4 11 4 14 0" stroke="#935073" strokeWidth="1.6" fill="none" />
          <circle cx="60" cy="82" r="5" fill="#F6DBC0" stroke="#935073" strokeWidth="1.5" />
          <circle cx="61.5" cy="81" r="2.6" fill="#502D55" opacity="0.28" />
        </g>
      )}
      {charm === 'bell' && (
        <g>
          <path d="M51 74c4 3 14 3 18 0" stroke="#935073" strokeWidth="2.4" fill="none" />
          <circle cx="60" cy="80" r="4.8" fill="#F6DBC0" stroke="#935073" strokeWidth="1.5" />
          <circle cx="60" cy="81.2" r="1.2" fill="#502D55" />
        </g>
      )}

      {/* cheer arms */}
      {(activeMood === 'cheer' || activeMood === 'blush') && (
        <>
          <ellipse cx="41" cy="76" rx="4.5" ry="7" transform="rotate(28 41 76)" fill="#F8F4E9" />
          <ellipse cx="79" cy="76" rx="4.5" ry="7" transform="rotate(-28 79 76)" fill="#F8F4E9" />
        </>
      )}
    </svg>
  );

  if (!interactive) {
    return <div className={className}>{svgContent}</div>;
  }

  return (
    <button
      type="button"
      onClick={triggerHop}
      aria-label={label}
      className={`relative inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6DBC0] cursor-pointer ${className}`}
    >
      {svgContent}
      {burstKey > 0 && (
        <span key={burstKey} className="pointer-events-none absolute inset-0" aria-hidden="true">
          <span
            className="animate-star-burst absolute top-1/4 left-1/4 text-[#F6DBC0]"
            style={{ '--tx': '-22px', '--ty': '-28px' } as React.CSSProperties}
          >
            <StarSpark className="h-4 w-4" />
          </span>
          <span
            className="animate-star-burst absolute top-1/4 right-1/4 text-[#F8F4E9]"
            style={{ '--tx': '20px', '--ty': '-32px' } as React.CSSProperties}
          >
            <StarSpark className="h-3.5 w-3.5" />
          </span>
          <span
            className="animate-star-burst absolute top-1/3 left-1/2 text-[#F6DBC0]"
            style={{ '--tx': '-4px', '--ty': '-36px' } as React.CSSProperties}
          >
            <StarSpark className="h-3 w-3" />
          </span>
        </span>
      )}
    </button>
  );
};

export const StarSpark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12 2l2.1 7.1L21 12l-6.9 2.9L12 22l-2.1-7.1L3 12l6.9-2.9L12 2z" />
  </svg>
);

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <rect width="36" height="36" rx="10" fill="#502D55" />
    <path
      d="M14.2 8.2c-1.8 0-2.6 2.8-2.2 6.6.2 1.8.8 3.2 1.5 4-2 1.2-3.3 3.2-3.3 5.5 0 3.7 3.5 6.4 7.8 6.4s7.8-2.7 7.8-6.4c0-2.3-1.3-4.3-3.3-5.5.7-.8 1.3-2.2 1.5-4 .4-3.8-.4-6.6-2.2-6.6-1.5 0-2.8 2.6-3.1 6-.2.2-.5.2-.7.2-.2 0-.5 0-.7-.2-.3-3.4-1.6-6-3.1-6z"
      fill="#F8F4E9"
    />
    <path d="M26 7l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1L26 7z" fill="#F6DBC0" />
    <circle cx="15.2" cy="22.8" r="1.1" fill="#2E1B32" />
    <circle cx="20.8" cy="22.8" r="1.1" fill="#2E1B32" />
    <path d="M16.8 25.2c.6.8 1.8.8 2.4 0" stroke="#935073" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);
