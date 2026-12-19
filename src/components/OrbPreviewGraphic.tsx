import React from 'react';
import { GameSkin } from '../game/skins';

interface OrbPreviewGraphicProps {
  skin: GameSkin;
  size?: number;
  className?: string;
  surfaceTone?: 'light' | 'dark';
}

/**
 * Crisp geometric SVG representation of each orb's 3D silhouette,
 * metallic/glass finish sheen, and prestige aura ring on a quiet studio plinth.
 */
export const OrbPreviewGraphic: React.FC<OrbPreviewGraphicProps> = ({
  skin,
  size = 44,
  className = '',
  surfaceTone,
}) => {
  const uid = `orb-${skin.id}-${size}-${surfaceTone ?? 'auto'}`;
  const { palette, orbShape, auraStyle, materialFinish } = skin;
  const darkPlinth = surfaceTone ? surfaceTone === 'dark' : skin.isDark;

  const renderCoreShape = () => {
    const common = {
      fill: `url(#${uid}-fill)`,
      stroke: palette.orbRing,
      strokeWidth: 2,
      strokeLinejoin: 'round' as const,
    };

    switch (orbShape) {
      case 'diamond':
        return <polygon points="32,12 52,32 32,52 12,32" {...common} />;
      case 'prism':
        return <polygon points="32,12 51,46 13,46" {...common} />;
      case 'ring':
        return (
          <circle
            cx="32"
            cy="32"
            r="14.5"
            fill="none"
            stroke={`url(#${uid}-fill)`}
            strokeWidth="7.5"
          />
        );
      case 'hexagon':
        return (
          <polygon points="32,12 49.3,22 49.3,42 32,52 14.7,42 14.7,22" {...common} />
        );
      case 'star':
        return (
          <polygon
            points="32,11 37.6,23.5 51.2,24.8 40.8,33.9 43.9,47.2 32,40.3 20.1,47.2 23.2,33.9 12.8,24.8 26.4,23.5"
            {...common}
          />
        );
      case 'nova':
        return (
          <polygon
            points="32,10 36.2,22.4 47.6,16.4 41.6,27.8 54,32 41.6,36.2 47.6,47.6 36.2,41.6 32,54 27.8,41.6 16.4,47.6 22.4,36.2 10,32 22.4,27.8 16.4,16.4 27.8,22.4"
            {...common}
          />
        );
      case 'shuriken':
        return (
          <polygon
            points="32,10 38,24 54,28 38,36 32,54 26,40 10,36 26,28"
            {...common}
          />
        );
      case 'origami':
        return <polygon points="32,11 50,35 32,45 14,35" {...common} />;
      case 'crescent':
        return (
          <path
            d="M39 14.5A18.5 18.5 0 1 0 47.5 41.5A14 14 0 1 1 39 14.5Z"
            {...common}
          />
        );
      case 'ducky':
        return (
          <g>
            {/* Plump rubber duck body */}
            <path
              d="M17 34 C16 44 23 48 33 48 C43 48 48 43 47 35 C46 31 42 30 39 30 C39 22 34 17 28 17 C22 17 18 22 19 28 C16 29 15 31 17 34 Z"
              fill={palette.orbCore}
              stroke="#B45309"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Bright orange beak */}
            <path
              d="M19 24 L11.5 26.2 L19.2 28.8 Z"
              fill="#F97316"
              stroke="#9A3412"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Wing tuck */}
            <path
              d="M27 36 C32 34 39 35 42 39 C38 42 31 42 27 39 Z"
              fill="#FACC15"
              stroke="#B45309"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Crisp cartoon eye + glint */}
            <circle cx="24.5" cy="23.5" r="2.1" fill="#18181B" />
            <circle cx="25.2" cy="22.8" r="0.7" fill="#FFFFFF" />
          </g>
        );
      case 'donut':
        return (
          <g>
            {/* Fried golden dough base */}
            <circle cx="32" cy="32" r="18" fill="#F5C07A" stroke="#92400E" strokeWidth="1.6" />
            {/* Glossy pink icing glaze */}
            <path
              d="M32 14.8 C41.5 14.8 49 22 48.5 31 C48.2 35.5 45.5 36.2 44 39 C42.2 42.3 39.2 47.4 33 48.2 C26.5 49 22.8 45.5 20.5 42.2 C18.4 39.2 15.2 37.8 15.2 32 C15.2 22.5 22.5 14.8 32 14.8 Z"
              fill={palette.orbCore}
            />
            {/* Donut center hole */}
            <circle cx="32" cy="32" r="6.2" fill={palette.bgBottom} stroke="#92400E" strokeWidth="1.4" />
            {/* Colorful sprinkles */}
            <rect x="24" y="19" width="4.5" height="1.8" rx="0.9" fill="#FEF08A" transform="rotate(-22 26 20)" />
            <rect x="36" y="18.5" width="4.5" height="1.8" rx="0.9" fill="#38BDF8" transform="rotate(28 38 19)" />
            <rect x="42" y="29" width="4.5" height="1.8" rx="0.9" fill="#A3E635" transform="rotate(75 44 30)" />
            <rect x="37" y="41" width="4.5" height="1.8" rx="0.9" fill="#FFFFFF" transform="rotate(-35 39 42)" />
            <rect x="21" y="38" width="4.5" height="1.8" rx="0.9" fill="#FDE047" transform="rotate(30 23 39)" />
            <rect x="18" y="26" width="4.5" height="1.8" rx="0.9" fill="#FB923C" transform="rotate(-65 20 27)" />
          </g>
        );
      case 'toiletRoll':
        return (
          <g>
            {/* Hanging loose sheet */}
            <path
              d="M42 24 L50 26 L49 46 L41 44 Z"
              fill="#F1F5F9"
              stroke="#64748B"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Quilted white cylinder body */}
            <path
              d="M17 22 L17 42 C17 46 24 48.5 31 48.5 C38 48.5 44 46 44 42 L44 22 Z"
              fill="#FFFFFF"
              stroke="#475569"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Perforation line */}
            <line
              x1="31"
              y1="28.5"
              x2="31"
              y2="47.5"
              stroke="#CBD5E1"
              strokeWidth="1.3"
              strokeDasharray="2.5 2.5"
            />
            {/* Top face oval */}
            <ellipse cx="30.5" cy="22" rx="13.5" ry="5.5" fill="#F8FAFC" stroke="#475569" strokeWidth="1.6" />
            {/* Cardboard core tube */}
            <ellipse cx="30.5" cy="22" rx="4.8" ry="2.1" fill="#A8A29E" stroke="#57534E" strokeWidth="1.2" />
          </g>
        );
      case 'visor':
        return (
          <g>
            {/* Backpack bump */}
            <rect x="13.5" y="25" width="7" height="16" rx="3.2" fill="#B91C1C" stroke="#7F1D1D" strokeWidth="1.4" />
            {/* Crewmate bean body */}
            <path
              d="M20 24 C20 15.5 26 12.5 33 12.5 C40.5 12.5 45.5 16.5 45.5 24.5 L45.5 44.5 C45.5 47.5 43.2 49.5 40.5 49.5 C37.8 49.5 36.2 47.5 36.2 45 L36.2 43.5 L29.2 43.5 L29.2 45 C29.2 47.5 27.6 49.5 24.8 49.5 C22 49.5 20 47.5 20 44.5 Z"
              fill={palette.orbCore}
              stroke="#7F1D1D"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Glossy cyan glass visor */}
            <rect
              x="29.5"
              y="19"
              width="18.5"
              height="11.5"
              rx="5.5"
              fill="#67E8F9"
              stroke="#0E7490"
              strokeWidth="1.6"
            />
            {/* Crisp visor specular highlight */}
            <rect x="33.5" y="21.4" width="9.5" height="3" rx="1.5" fill="#FFFFFF" opacity="0.88" />
          </g>
        );
      case 'rocket':
        return (
          <g transform="rotate(28 32 32)">
            {/* Thruster flame */}
            <path d="M27.5 44 L32 55 L36.5 44 Z" fill="#FACC15" />
            <path d="M29.2 44 L32 51.5 L34.8 44 Z" fill="#F97316" />
            {/* Twin fins */}
            <path d="M24 35 L16 44 L24.5 43 Z" fill="#EF4444" stroke="#991B1B" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M40 35 L48 44 L39.5 43 Z" fill="#EF4444" stroke="#991B1B" strokeWidth="1.2" strokeLinejoin="round" />
            {/* Rocket fuselage */}
            <path
              d="M32 10 C38 16 40.5 25 40 43.5 L24 43.5 C23.5 25 26 16 32 10 Z"
              fill="#F8FAFC"
              stroke="#334155"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Red nosecone cap */}
            <path d="M32 10 C35.5 13.5 37.6 17.5 38.6 21.5 L25.4 21.5 C26.4 17.5 28.5 13.5 32 10 Z" fill="#22C55E" />
            {/* Porthole window */}
            <circle cx="32" cy="29.5" r="4.6" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.6" />
            <circle cx="30.6" cy="28.1" r="1.4" fill="#FFFFFF" opacity="0.85" />
          </g>
        );
      case 'coin':
        return (
          <g>
            {/* Outer gold coin rim */}
            <circle cx="32" cy="32" r="18.5" fill="#FACC15" stroke="#B45309" strokeWidth="2" />
            {/* Recessed inner coin face */}
            <circle cx="32" cy="32" r="14" fill="#FDE047" stroke="#D97706" strokeWidth="1.4" />
            {/* Embossed Ð symbol */}
            <path
              d="M27.5 23.5 L33.5 23.5 C38.5 23.5 41.5 26.8 41.5 32 C41.5 37.2 38.5 40.5 33.5 40.5 L27.5 40.5 Z"
              fill="none"
              stroke="#92400E"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <line x1="23.5" y1="32" x2="36.5" y2="32" stroke="#92400E" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        );
      case 'voxel':
        return (
          <g>
            {/* Isometric Minecraft grass-top dirt cube */}
            <polygon points="32,12 50,21 32,30 14,21" fill="#4ADE80" stroke="#166534" strokeWidth="1.5" strokeLinejoin="round" />
            <polygon points="14,21 32,30 32,50 14,41" fill="#A16207" stroke="#713F12" strokeWidth="1.5" strokeLinejoin="round" />
            <polygon points="50,21 32,30 32,50 50,41" fill="#78350F" stroke="#451A03" strokeWidth="1.5" strokeLinejoin="round" />
            {/* Hanging grass turf overhang */}
            <polygon points="14,21 32,30 32,35 26,33 20,31 14,26" fill="#22C55E" />
            <polygon points="50,21 32,30 32,35 38,32 44,30 50,26" fill="#16A34A" />
          </g>
        );
      case 'ornament':
        return (
          <g>
            {/* Gold hanging loop & cap */}
            <circle cx="32" cy="11.5" r="3" fill="none" stroke="#FACC15" strokeWidth="1.8" />
            <rect x="27" y="13.5" width="10" height="5" rx="1.5" fill="#FACC15" stroke="#B45309" strokeWidth="1.2" />
            {/* Ruby bauble sphere */}
            <circle cx="32" cy="35" r="16.5" fill="#DC2626" stroke="#991B1B" strokeWidth="1.8" />
            {/* Gold festive chevron band */}
            <path d="M16.5 34 L24 38 L32 32 L40 38 L47.5 34" fill="none" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="25" cy="27" r="2.2" fill="#FFFFFF" opacity="0.65" />
          </g>
        );
      case 'snowflake':
        return (
          <g stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round">
            {[0, 60, 120].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 32 32)`}>
                <line x1="32" y1="12" x2="32" y2="52" />
                <path d="M27 18 L32 22 L37 18" fill="none" strokeWidth="2" />
                <path d="M27 46 L32 42 L37 46" fill="none" strokeWidth="2" />
              </g>
            ))}
            <circle cx="32" cy="32" r="5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
          </g>
        );
      case 'beachball':
        return (
          <g>
            <circle cx="32" cy="32" r="17.5" fill="#FFFFFF" stroke="#0E7490" strokeWidth="1.6" />
            {/* Multi-panel summer beach stripes */}
            <path d="M32 14.5 A17.5 17.5 0 0 1 48 25 L32 32 Z" fill="#FB7185" />
            <path d="M48 25 A17.5 17.5 0 0 1 42 46.5 L32 32 Z" fill="#FACC15" />
            <path d="M42 46.5 A17.5 17.5 0 0 1 20 44.5 L32 32 Z" fill="#06B6D4" />
            <path d="M20 44.5 A17.5 17.5 0 0 1 16 25 L32 32 Z" fill="#FB923C" />
            <circle cx="32" cy="32" r="4.2" fill="#FFFFFF" stroke="#0E7490" strokeWidth="1.4" />
          </g>
        );
      case 'neural':
        return (
          <g>
            {/* Holographic AI cube-octahedron core + synaptic nodes */}
            <polygon points="32,12 49,22 49,42 32,52 15,42 15,22" fill={`url(#${uid}-fill)`} stroke="#22D3EE" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="32,19 42,32 32,45 22,32" fill="none" stroke="#E0F2FE" strokeWidth="1.5" opacity="0.85" />
            <circle cx="32" cy="32" r="4" fill="#FFFFFF" />
            <circle cx="32" cy="12" r="2.2" fill="#22D3EE" />
            <circle cx="49" cy="42" r="2.2" fill="#C084FC" />
            <circle cx="15" cy="42" r="2.2" fill="#22D3EE" />
          </g>
        );
      case 'saturn':
        return (
          <g>
            {/* Back ring */}
            <ellipse cx="32" cy="32" rx="24" ry="7.5" transform="rotate(-22 32 32)" fill="none" stroke="#FACC15" strokeWidth="3.5" opacity="0.7" />
            {/* Planet core */}
            <circle cx="32" cy="32" r="13.5" fill={`url(#${uid}-fill)`} stroke="#C4B5FD" strokeWidth="1.6" />
            {/* Front ring sweep */}
            <path d="M11 40.5 A24 7.5 -22 0 0 53 23.5" fill="none" stroke="#FDE047" strokeWidth="3.8" strokeLinecap="round" />
          </g>
        );
      case 'ufo':
        return (
          <g>
            {/* Neon tractor beam */}
            <polygon points="24,38 40,38 45,51 19,51" fill="#4ADE80" opacity="0.28" />
            {/* Glass cockpit dome */}
            <path d="M22 30 C22 20 42 20 42 30 Z" fill="#67E8F9" stroke="#0E7490" strokeWidth="1.6" />
            {/* Metallic saucer rim */}
            <ellipse cx="32" cy="32" rx="20" ry="7" fill="#CBD5E1" stroke="#334155" strokeWidth="1.8" />
            {/* Rim lights */}
            <circle cx="20" cy="32" r="2" fill="#4ADE80" />
            <circle cx="32" cy="34.5" r="2.2" fill="#FACC15" />
            <circle cx="44" cy="32" r="2" fill="#4ADE80" />
          </g>
        );
      case 'boba':
        return (
          <g>
            {/* Wide boba straw */}
            <rect x="33" y="10" width="5" height="16" rx="1.5" fill="#451A03" transform="rotate(14 35 18)" />
            {/* Cup body */}
            <path d="M19 22 L45 22 L41.5 48 C41.2 50 38 51 32 51 C26 51 22.8 50 22.5 48 Z" fill="#E8C39E" stroke="#78350F" strokeWidth="1.7" strokeLinejoin="round" />
            {/* Cream lid */}
            <ellipse cx="32" cy="22" rx="14" ry="3.5" fill="#FFFBEB" stroke="#78350F" strokeWidth="1.6" />
            {/* Tapioca pearls */}
            <circle cx="26" cy="45" r="2.6" fill="#291408" />
            <circle cx="32" cy="46.5" r="2.7" fill="#291408" />
            <circle cx="38" cy="44.8" r="2.5" fill="#291408" />
            <circle cx="29" cy="40.5" r="2.3" fill="#291408" />
            <circle cx="35.5" cy="40.8" r="2.3" fill="#291408" />
          </g>
        );
      case 'disco':
        return (
          <g>
            <circle cx="32" cy="32" r="17.5" fill="#CBD5E1" stroke="#475569" strokeWidth="1.6" />
            {/* Mirror tile grid */}
            <ellipse cx="32" cy="32" rx="17.5" ry="6" fill="none" stroke="#64748B" strokeWidth="1.1" />
            <ellipse cx="32" cy="32" rx="8" ry="17.5" fill="none" stroke="#64748B" strokeWidth="1.1" />
            <line x1="14.5" y1="32" x2="49.5" y2="32" stroke="#64748B" strokeWidth="1.1" />
            <line x1="32" y1="14.5" x2="32" y2="49.5" stroke="#64748B" strokeWidth="1.1" />
            {/* Highlight sparkle tiles */}
            <rect x="23" y="21" width="5" height="5" rx="0.8" fill="#FFFFFF" opacity="0.92" />
            <rect x="34" y="27" width="5" height="4.5" rx="0.8" fill="#F472B6" opacity="0.85" />
            <rect x="26" y="34" width="5" height="4.5" rx="0.8" fill="#38BDF8" opacity="0.85" />
          </g>
        );
      case 'circle':
      default:
        return <circle cx="32" cy="32" r="17.5" {...common} />;
    }
  };

  const renderAura = () => {
    if (auraStyle === 'bubbles') {
      return (
        <g>
          <circle cx="12" cy="18" r="4.2" fill="#BAE6FD" fillOpacity="0.45" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="52" cy="15" r="3.2" fill="#BAE6FD" fillOpacity="0.45" stroke="#FFFFFF" strokeWidth="1.1" />
          <circle cx="51" cy="48" r="4.6" fill="#BAE6FD" fillOpacity="0.4" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="14" cy="49" r="2.6" fill="#BAE6FD" fillOpacity="0.5" stroke="#FFFFFF" strokeWidth="1" />
        </g>
      );
    }
    if (auraStyle === 'sprinkles') {
      return (
        <g>
          <rect x="9" y="14" width="5" height="2" rx="1" fill="#F43F5E" transform="rotate(-30 11 15)" />
          <rect x="49" y="13" width="5" height="2" rx="1" fill="#38BDF8" transform="rotate(28 51 14)" />
          <rect x="51" y="45" width="5" height="2" rx="1" fill="#FACC15" transform="rotate(-40 53 46)" />
          <rect x="9" y="46" width="5" height="2" rx="1" fill="#A3E635" transform="rotate(35 11 47)" />
          <circle cx="32" cy="7" r="1.8" fill="#FB923C" />
          <circle cx="32" cy="57" r="1.8" fill="#EC4899" />
        </g>
      );
    }
    if (auraStyle === 'diamondHands') {
      return (
        <g>
          <circle
            cx="32"
            cy="32"
            r="25"
            fill="none"
            stroke="#4ADE80"
            strokeWidth="1.2"
            strokeDasharray="5 5"
            strokeOpacity="0.7"
          />
          <polygon points="12,15 15.5,18.5 12,22 8.5,18.5" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="0.9" />
          <polygon points="52,44 55.5,47.5 52,51 48.5,47.5" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="0.9" />
          <polygon points="51,12 53.8,14.8 51,17.6 48.2,14.8" fill="#4ADE80" />
        </g>
      );
    }
    if (auraStyle === 'alertPing') {
      return (
        <g>
          <circle
            cx="32"
            cy="32"
            r="25.5"
            fill="none"
            stroke="#EF4444"
            strokeWidth="1.4"
            strokeDasharray="10 6"
            strokeOpacity="0.78"
          />
          {/* Floating ! emergency alert badge */}
          <circle cx="51" cy="13" r="6.8" fill="#EF4444" stroke="#FEE2E2" strokeWidth="1.2" />
          <line x1="51" y1="9.6" x2="51" y2="13.8" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="51" cy="16.4" r="1.15" fill="#FFFFFF" />
        </g>
      );
    }
    if (auraStyle === 'satellites') {
      return (
        <g opacity="0.9">
          <ellipse
            cx="32"
            cy="32"
            rx="27"
            ry="11"
            transform="rotate(-26 32 32)"
            fill="none"
            stroke={palette.orbRing}
            strokeWidth="1.25"
            strokeOpacity="0.65"
          />
          <circle cx="54" cy="21" r="2.8" fill={palette.sweetSpot} />
          <circle cx="11" cy="43" r="2.3" fill={palette.sweetSpot} />
        </g>
      );
    }
    if (auraStyle === 'crownRing') {
      return (
        <g>
          <circle
            cx="32"
            cy="32"
            r="25.5"
            fill="none"
            stroke={palette.sweetSpot}
            strokeWidth="1.5"
            strokeDasharray="6 4"
            strokeOpacity="0.85"
          />
          <polygon points="32,3 34.4,7.8 32,9.5 29.6,7.8" fill={palette.sweetSpot} />
          <polygon points="56,32 51.2,34.4 49.5,32 51.2,29.6" fill={palette.sweetSpot} />
          <polygon points="8,32 12.8,29.6 14.5,32 12.8,34.4" fill={palette.sweetSpot} />
        </g>
      );
    }
    if (auraStyle === 'prismHalo') {
      return (
        <g>
          <polygon
            points="32,4 56.2,18 56.2,46 32,60 7.8,46 7.8,18"
            fill="none"
            stroke={palette.prismGate}
            strokeWidth="1.4"
            strokeOpacity="0.85"
          />
        </g>
      );
    }
    if (auraStyle === 'solarCorona') {
      return (
        <g>
          <circle
            cx="32"
            cy="32"
            r="24.5"
            fill="none"
            stroke={palette.sweetSpot}
            strokeWidth="1.5"
            strokeOpacity="0.85"
          />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="32"
              y1="4.5"
              x2="32"
              y2="9.2"
              stroke={palette.sweetSpot}
              strokeWidth="2"
              strokeLinecap="round"
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
        </g>
      );
    }
    return (
      <circle
        cx="32"
        cy="32"
        r="24.5"
        fill="none"
        stroke={palette.sweetSpot}
        strokeWidth="1.4"
        strokeDasharray="16 58"
        strokeLinecap="round"
        strokeOpacity="0.8"
      />
    );
  };

  const sheenOpacity =
    materialFinish === 'iridescent' || materialFinish === 'obsidianGold'
      ? 0.56
      : materialFinish === 'crystal' || materialFinish === 'brushedMetal' || materialFinish === 'anodized'
        ? 0.44
        : 0.24;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={darkPlinth ? '#161D2E' : '#F6F2EA'} />
          <stop offset="100%" stopColor={darkPlinth ? '#0E1320' : '#EBE4D7'} />
        </linearGradient>
        <radialGradient id={`${uid}-plinth`} cx="50%" cy="46%" r="48%">
          <stop offset="0%" stopColor={palette.orbCore} stopOpacity={darkPlinth ? '0.18' : '0.11'} />
          <stop offset="100%" stopColor={palette.orbCore} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-fill`} x1="14" y1="12" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.orbCore} />
          <stop offset="100%" stopColor={palette.orbRing} stopOpacity="0.92" />
        </linearGradient>
        <radialGradient id={`${uid}-spec`} cx="38%" cy="32%" r="48%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={sheenOpacity} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="16"
        fill={`url(#${uid}-bg)`}
        stroke={darkPlinth ? 'rgba(255,255,255,0.1)' : 'rgba(28,25,23,0.09)'}
        strokeWidth="1.2"
      />
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${uid}-plinth)`} />

      {renderAura()}
      {renderCoreShape()}
      <circle cx="29" cy="27" r="14" fill={`url(#${uid}-spec)`} />
    </svg>
  );
};
