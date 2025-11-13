import React from "react";

type Props = {
  size?: number;
  className?: string;
};

export default function StarIcon({ size = 14, className }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      fill="currentColor" /* цвет берётся из CSS (currentColor) */
    >
      <path d="M12 2.5l2.92 5.92 6.54.95-4.73 4.61 1.12 6.52L12 17.9l-5.85 3.1 1.12-6.52L2.54 9.37l6.54-.95L12 2.5z"/>
    </svg>
  );
}
