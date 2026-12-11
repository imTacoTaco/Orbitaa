import React from 'react';
import { GameSkin } from '../game/skins';

interface OrbitaLogoProps {
  skin: GameSkin;
  compact?: boolean;
}

export const OrbitaLogo: React.FC<OrbitaLogoProps> = ({ skin, compact = false }) => {
  const { ink, orbCore, sweetSpot, anchorClassic, surface } = skin.palette;

  return (
    <div className="flex flex-col items-center select-none">
      <svg
        viewBox="0 0 312 76"
        className={compact ? 'w-44 h-auto' : 'w-56 sm:w-68 h-auto'}
        role="img"
        aria-label="ORBITA"
      >
        {/* Architectural Orbital 'O' with Precision Outer Halo & Golden Sweet Arc */}
        <g transform="translate(38, 39)">
          <circle
            cx="0"
            cy="0"
            r="26"
            fill="none"
            stroke={ink}
            strokeOpacity="0.16"
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />
          <circle cx="0" cy="0" r="19.5" fill="none" stroke={ink} strokeWidth="5.8" />
          {/* Golden sweet-spot arc overlaid cleanly on upper rim */}
          <path
            d="M -13.8 -13.8 A 19.5 19.5 0 0 1 13.8 -13.8"
            fill="none"
            stroke={sweetSpot}
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          {/* Inner precision anchor core */}
          <circle cx="0" cy="0" r="5.4" fill={anchorClassic} />
          <circle cx="0" cy="0" r="2.1" fill={surface} />
          {/* Sculpted Spark Orb riding the orbital rim */}
          <circle cx="14.2" cy="-14.2" r="5.6" fill={orbCore} stroke={ink} strokeWidth="2" />
          <circle cx="12.6" cy="-15.8" r="1.5" fill="#FFFFFF" fillOpacity="0.82" />
        </g>

        {/* Bold geometric letterforms paired with tight architectural tracking */}
        <text
          x="70"
          y="55"
          fill={ink}
          fontFamily="Outfit, sans-serif"
          fontWeight="800"
          fontSize="47"
          letterSpacing="5.5"
        >
          RBITA
        </text>
      </svg>
    </div>
  );
};
