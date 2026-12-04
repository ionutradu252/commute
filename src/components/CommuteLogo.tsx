interface CommuteLogoProps {
  isDarkTheme: boolean;
  size?: 'sm' | 'md';
  showWordmark?: boolean;
}

/**
 * Official Figma Brand Mark ("Rute convergente") with local downloaded SVGs.
 */
export function CommuteLogo({
  isDarkTheme,
  size = 'md',
  showWordmark = true,
}: CommuteLogoProps) {
  const base = import.meta.env.BASE_URL;
  const routesSrc = isDarkTheme ? `${base}brand/routes-dark.svg` : `${base}brand/routes-light.svg`;
  const terminalSrc = isDarkTheme ? `${base}brand/terminal-dark.svg` : `${base}brand/terminal-light.svg`;
  const iconDim = size === 'sm' ? 'size-7' : 'size-8';
  const textClass = size === 'sm' ? 'text-[19px]' : 'text-[22px]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative inline-block shrink-0 overflow-hidden ${iconDim}`}
        aria-hidden="true"
      >
        <span className="absolute inset-[18.72%_22.5%_19.69%_19.26%]">
          <img alt="" src={routesSrc} className="block max-w-none size-full" />
        </span>
        <span className="absolute inset-[68.12%_20.62%_21.88%_69.38%]">
          <img alt="" src={terminalSrc} className="block max-w-none size-full" />
        </span>
        <span className="absolute inset-[56.25%_26.87%_33.75%_63.13%]">
          <img alt="" src={terminalSrc} className="block max-w-none size-full" />
        </span>
        <span className="absolute inset-[20.62%_17.5%_69.38%_72.5%]">
          <img alt="" src={terminalSrc} className="block max-w-none size-full" />
        </span>
      </span>
      {showWordmark && (
        <span
          className={`font-semibold tracking-[-0.025em] text-[var(--ink)] ${textClass}`}
        >
          commute
        </span>
      )}
    </span>
  );
}
