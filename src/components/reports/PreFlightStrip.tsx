import {
  getStatusDotColor,
  getStatusLabelZh,
  type PreFlightLightItem,
} from '../../services/healthAudit';

interface PreFlightStripProps {
  lights: PreFlightLightItem[];
  onJumpToTracking?: () => void;
}

export function PreFlightStrip({ lights, onJumpToTracking }: PreFlightStripProps) {
  return (
    <section
      aria-label="起飛前 5 燈檢查條"
      className="sp-card px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-hairline">
        <span className="text-[12px] font-semibold text-ink">
          起飛前 5 燈檢查閘門
        </span>
        {onJumpToTracking && (
          <button
            type="button"
            onClick={onJumpToTracking}
            className="text-[11px] font-medium text-ink-muted hover:text-ink hover:underline"
          >
            前往追蹤體檢
          </button>
        )}
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {lights.map((light) => (
          <div
            key={light.id}
            className="rounded-sm border border-hairline bg-surface-1 px-3 py-2"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] font-medium text-ink">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: getStatusDotColor(light.status) }}
                />
                <span className="truncate">{light.label}</span>
              </span>
              <span className="mono-metric shrink-0 text-[10px] text-ink-subtle">
                {getStatusLabelZh(light.status)}
              </span>
            </div>
            <div className="mt-1 truncate text-[11px] text-ink-muted">
              {light.summary}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
