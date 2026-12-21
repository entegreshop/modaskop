"use client";

import React from "react";

export function ModaskopLogo({ className = "h-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 212 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="MODASKOP"
      role="img"
    >
      <rect x="0" y="3" width="26" height="26" rx="6" fill="#111111" />
      <path
        d="M6.5 22V10H9.6L13 16.4L16.4 10H19.5V22H16.8V14.4L13.8 19.9H12.2L9.2 14.4V22H6.5Z"
        fill="#FFFFFF"
      />
      <circle cx="21.5" cy="8.5" r="2.2" fill="#E11D48" />
      <text
        x="36"
        y="22.5"
        fill="#111111"
        fontFamily="Manrope, Inter, system-ui, sans-serif"
        fontSize="19"
        fontWeight="800"
        letterSpacing="3.2"
      >
        MODASKOP
      </text>
    </svg>
  );
}
