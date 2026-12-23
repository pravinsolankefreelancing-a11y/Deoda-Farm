interface DewadaLogoProps {
  name?: string;
  light?: boolean;
  compact?: boolean;
}

export function DewadaLogo({
  name = 'Dewada Green',
  light = false,
  compact = false,
}: DewadaLogoProps) {
  const words = name.trim().split(/\s+/);
  const firstWord = words[0] ?? 'Dewada';
  const restWords = words.slice(1).join(' ');
  const ink = light ? '#F5F3ED' : '#172B25';
  const accent = light ? '#C4A46B' : '#254638';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={compact ? '28' : '34'}
        height={compact ? '28' : '34'}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M18 31C18 31 18 19 18 14"
          stroke={ink}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M18 22C12 22 7 17.5 7 11.5C13 11.5 18 16 18 22Z"
          fill={ink}
          fillOpacity={light ? '0.92' : '0.95'}
        />
        <path
          d="M18 18C24 18 29 13.5 29 7.5C23 7.5 18 12 18 18Z"
          fill={accent}
        />
        <path
          d="M18 22C14.5 18.5 11.5 15.5 8.5 13"
          stroke={light ? '#172B25' : '#F5F3ED'}
          strokeWidth="1"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
        <path
          d="M18 18C21.5 14.5 24.5 11.5 27.5 9"
          stroke={light ? '#172B25' : '#F5F3ED'}
          strokeWidth="1"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
      </svg>
      <span
        className={`font-display tracking-[0.04em] leading-none uppercase ${
          light ? 'text-[#F5F3ED]' : 'text-[#172B25]'
        } ${compact ? 'text-[15px]' : 'text-[17px]'}`}
      >
        {restWords ? (
          <>
            <span>{firstWord}</span>{' '}
            <span className={light ? 'text-[#C4A46B]' : 'text-[#254638]'}>{restWords}</span>
          </>
        ) : (
          <span>{firstWord}</span>
        )}
      </span>
    </span>
  );
}
