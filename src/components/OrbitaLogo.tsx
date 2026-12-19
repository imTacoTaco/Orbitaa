import React from 'react';
import { GameSkin } from '../game/skins';

interface OrbitaLogoProps {
  skin: GameSkin;
  compact?: boolean;
  align?: 'center' | 'left';
}

export const OrbitaLogo: React.FC<OrbitaLogoProps> = ({
  skin,
  compact = false,
  align = 'center',
}) => {
  const { ink, orbCore, sweetSpot, prismGate } = skin.palette;

  return (
    <div
      className={`flex flex-col select-none ${
        align === 'left' ? 'items-start' : 'items-center'
      }`}
    >
      <svg
        viewBox="0 0 320 68"
        className={compact ? 'w-44 sm:w-48 h-auto' : 'w-52 sm:w-64 h-auto'}
        role="img"
        aria-label="ORBITA"
      >
        {/* Precision Dual-Axis Orbital Gyroscope Crest */}
        <g transform="translate(34, 34)">
          {/* Outer corner calibration ticks */}
          <path
            d="M -26 -14 L -26 -24 L -16 -24 M 16 -24 L 26 -24 L 26 -14 M 26 14 L 26 24 L 16 24 M -16 24 L -26 24 L -26 14"
            fill="none"
            stroke={prismGate}
            strokeOpacity="0.5"
            strokeWidth="1.5"
            strokeLinecap="square"
          />

          {/* Swept inclined orbital trajectory ellipse */}
          <ellipse
            cx="0"
            cy="0"
            rx="24"
            ry="11"
            transform="rotate(-28)"
            fill="none"
            stroke={prismGate}
            strokeWidth="2.4"
            strokeOpacity="0.82"
          />

          {/* Primary circular gimbal ring */}
          <circle
            cx="0"
            cy="0"
            r="16.5"
            fill="none"
            stroke={ink}
            strokeOpacity="0.88"
            strokeWidth="3.6"
          />

          {/* Glowing Champagne Gold Sweet-Spot Launch Arc */}
          <path
            d="M -11.8 -11.6 A 16.5 16.5 0 0 1 13.8 -9.1"
            fill="none"
            stroke={sweetSpot}
            strokeWidth="4.8"
            strokeLinecap="butt"
          />

          {/* Precision center anchor diamond */}
          <rect
            x="-3.6"
            y="-3.6"
            width="7.2"
            height="7.2"
            transform="rotate(45)"
            fill={prismGate}
          />

          {/* Solar Tangerine Orb riding the outer apex */}
          <circle cx="14.5" cy="-10.5" r="5.2" fill={orbCore} stroke={ink} strokeWidth="1.6" />
          <circle cx="13.2" cy="-11.8" r="1.4" fill="#FFFFFF" fillOpacity="0.9" />
        </g>

        {/* Sculpted Oxanium Angular Wordmark */}
        <text
          x="74"
          y="46"
          fill={ink}
          fontFamily="Oxanium, sans-serif"
          fontWeight="800"
          fontSize="41"
          letterSpacing="6.5"
        >
          ORBITA
        </text>

        {/* Razor-thin horizontal telemetry rule beneath wordmark */}
        <line
          x1="75"
          y1="56"
          x2="196"
          y2="56"
          stroke={prismGate}
          strokeOpacity="0.6"
          strokeWidth="2"
        />
        <line
          x1="202"
          y1="56"
          x2="238"
          y2="56"
          stroke={orbCore}
          strokeWidth="2"
        />
        <line
          x1="244"
          y1="56"
          x2="294"
          y2="56"
          stroke={sweetSpot}
          strokeOpacity="0.7"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
};
