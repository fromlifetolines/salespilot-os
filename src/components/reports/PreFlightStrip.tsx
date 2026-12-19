import {
  getStatusLabelZh,
  type PreFlightLightItem,
} from '../../services/healthAudit';

interface PreFlightStripProps {
  lights: PreFlightLightItem[];
  onJumpToTracking?: () => void;
}

function getBadgeStyle(status: PreFlightLightItem['status']): {
  dot: string;
  pill: string;
} {
  switch (status) {
    case 'pass':
      return {
        dot: '#16A34A',
        pill: 'border-[#16A34A]/35 bg-[#F0FDF4] text-[#15803D]',
      };
    case 'fail':
      return {
        dot: '#DC2626',
        pill: 'border-[#DC2626]/35 bg-[#FEF2F2] text-[#B91C1C]',
      };
    case 'warn':
      return {
        dot: '#D97706',
        pill: 'border-[#D97706]/35 bg-[#FFFBEB] text-[#B45309]',
      };
    default:
      return {
        dot: '#52525B',
        pill: 'border-[#D4D4D8] bg-[#F4F4F5] text-[#3F3F46]',
      };
  }
}

export function PreFlightStrip({ lights, onJumpToTracking }: PreFlightStripProps) {
  return (
    <section
      aria-label="起飛前 5 燈檢查條"
      className="sp-card px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2.5">
        <span className="text-[12px] font-semibold text-ink">
          起飛前 5 燈檢查閘門
        </span>
        {onJumpToTracking && (
          <button
            type="button"
            onClick={onJumpToTracking}
            className="text-[11px] font-medium text-ink-muted hover:text-ink hover:underline"
          >
            前往檢核明細
          </button>
        )}
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {lights.map((light) => {
          const style = getBadgeStyle(light.status);
          return (
            <div
              key={light.id}
              className="rounded-sm border border-hairline bg-surface-1 px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="min-w-0 truncate text-[12px] font-semibold text-ink">
                  {light.label}
                </span>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap ${style.pill}`}
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: style.dot }}
                  />
                  {getStatusLabelZh(light.status)}
                </span>
              </div>
              <div className="mt-1.5 truncate text-[11px] text-ink-muted">
                {light.summary}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
