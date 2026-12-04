import { Star } from 'lucide-react';

interface StarRatingProps {
  value: number | null;
  onChange: (rating: number) => void;
  size?: 'md' | 'lg';
  label: string;
  disabled?: boolean;
}

export function StarRating({
  value,
  onChange,
  size = 'md',
  label,
  disabled = false,
}: StarRatingProps) {
  const activeValue = value ?? 0;

  const starSizeClasses =
    size === 'lg' ? 'h-9 w-9 sm:h-11 sm:w-11' : 'h-7 w-7 sm:h-8 sm:w-8';

  const buttonPaddingClasses =
    size === 'lg' ? 'p-1.5 sm:p-2' : 'p-1 sm:p-1.5';

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex items-center gap-1 sm:gap-2 select-none"
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const isFilled = star <= activeValue;
        const isSelected = value === star;

        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`${star} out of 5 stars`}
            disabled={disabled}
            onClick={() => !disabled && onChange(star)}
            className={`${buttonPaddingClasses} rounded-xl transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-clinical-sky/60 ${
              disabled
                ? 'cursor-not-allowed opacity-60'
                : 'cursor-pointer active:scale-95'
            }`}
          >
            <Star
              className={`${starSizeClasses} transition-colors duration-150 ${
                isFilled
                  ? 'fill-amber-400 text-amber-400 drop-shadow-[0_2px_6px_rgba(251,191,36,0.35)]'
                  : 'fill-slate-100 text-slate-300'
              }`}
              strokeWidth={1.75}
            />
          </button>
        );
      })}
    </div>
  );
}
