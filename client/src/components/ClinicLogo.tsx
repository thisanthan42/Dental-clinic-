interface ClinicLogoProps {
  size?: 'sm' | 'md' | 'lg';
  centered?: boolean;
}

export function ClinicLogo({ size = 'md', centered = false }: ClinicLogoProps) {
  const iconBoxClasses =
    size === 'lg'
      ? 'h-14 w-14 rounded-2xl'
      : size === 'sm'
        ? 'h-9 w-9 rounded-xl'
        : 'h-11 w-11 rounded-xl';

  const svgClasses =
    size === 'lg' ? 'h-9 w-9' : size === 'sm' ? 'h-5 w-5' : 'h-7 w-7';

  const titleClasses =
    size === 'lg' ? 'text-xl sm:text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div
      className={`inline-flex items-center gap-3 ${
        centered ? 'flex-col text-center gap-2.5' : 'text-left'
      }`}
    >
      <div
        className={`${iconBoxClasses} relative flex items-center justify-center bg-gradient-to-br from-sky-50 to-teal-50 border border-clinical-sky/20 shadow-sm shrink-0`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={svgClasses}
        >
          <defs>
            <linearGradient id="dentalToothGrad" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#0D9488" />
            </linearGradient>
          </defs>
          {/* Stylized tooth silhouette */}
          <path
            d="M16.2 10.5C12.3 10.5 9.5 13.7 9.5 18.2C9.5 23.3 12.1 26.8 13.7 32.1C14.7 35.4 15.6 39.2 18.1 39.2C20.2 39.2 21.1 34.4 24 34.4C26.9 34.4 27.8 39.2 29.9 39.2C32.4 39.2 33.3 35.4 34.3 32.1C35.9 26.8 38.5 23.3 38.5 18.2C38.5 13.7 35.7 10.5 31.8 10.5C29.1 10.5 26.8 12.1 24 12.1C21.2 12.1 18.9 10.5 16.2 10.5Z"
            fill="url(#dentalToothGrad)"
            fillOpacity="0.14"
            stroke="url(#dentalToothGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Gentle smile arc */}
          <path
            d="M18.5 22.8C20.1 24.7 22 25.6 24 25.6C26 25.6 27.9 24.7 29.5 22.8"
            stroke="#0D9488"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Sparkle accent */}
          <path
            d="M36.5 7.5L37.4 10.1L40 11L37.4 11.9L36.5 14.5L35.6 11.9L33 11L35.6 10.1L36.5 7.5Z"
            fill="#0EA5E9"
          />
        </svg>
      </div>

      <div>
        <span
          className={`${titleClasses} font-semibold tracking-tight text-text-primary block leading-tight`}
        >
          Dental Clinic
        </span>
        <span className="text-xs font-medium text-clinical-teal tracking-wide block mt-0.5">
          Gentle &amp; Modern Dentistry
        </span>
      </div>
    </div>
  );
}
