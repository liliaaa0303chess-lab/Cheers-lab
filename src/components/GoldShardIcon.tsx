import React, { useId } from 'react';

interface GoldShardIconProps {
  className?: string;
}

export const GoldShardIcon: React.FC<GoldShardIconProps> = ({
  className = 'w-4 h-4 shrink-0 inline-block',
}) => {
  const uid = useId().replace(/:/g, '_');
  const brightGradId = `${uid}_bright`;
  const midGradId = `${uid}_mid`;
  const deepGradId = `${uid}_deep`;
  const rimGradId = `${uid}_rim`;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={brightGradId} x1="15%" y1="5%" x2="85%" y2="85%">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="45%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id={midGradId} x1="20%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#fcd34d" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id={deepGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>

      {/* Main primary crystal shard */}
      <polygon
        points="12.5,1.6 18.8,8.4 16.4,19.4 10.6,22.4 5.8,15.8 7.2,6.8"
        fill={`url(#${midGradId})`}
        stroke={`url(#${rimGradId})`}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* Upper-left bright specular facet */}
      <polygon
        points="12.5,1.6 7.2,6.8 11.6,12.2 14.3,7.2"
        fill={`url(#${brightGradId})`}
      />
      {/* Lower-right shaded crystal plane */}
      <polygon
        points="18.8,8.4 16.4,19.4 10.6,22.4 11.6,12.2 14.3,7.2"
        fill={`url(#${deepGradId})`}
        opacity="0.88"
      />
      {/* Inner luminous core facet */}
      <polygon
        points="11.6,12.2 14.3,7.2 18.8,8.4 14.6,15.6"
        fill="#fbbf24"
        opacity="0.72"
      />
      {/* Left lower bevel */}
      <polygon
        points="7.2,6.8 5.8,15.8 10.6,22.4 11.6,12.2"
        fill="#f59e0b"
        opacity="0.78"
      />
      {/* Sharp internal ridge highlights */}
      <polyline
        points="12.5,1.6 14.3,7.2 11.6,12.2 10.6,22.4"
        fill="none"
        stroke="#fef3c7"
        strokeWidth="0.8"
        strokeLinejoin="round"
        opacity="0.9"
      />
      <line
        x1="7.2"
        y1="6.8"
        x2="11.6"
        y2="12.2"
        stroke="#fffbeb"
        strokeWidth="0.7"
        opacity="0.8"
      />
      {/* Small floating splinter shard accent */}
      <polygon
        points="19.6,3.2 21.4,5.4 19.8,7.4 18.4,5.2"
        fill={`url(#${brightGradId})`}
        stroke="#f59e0b"
        strokeWidth="0.55"
        strokeLinejoin="round"
      />
    </svg>
  );
};
