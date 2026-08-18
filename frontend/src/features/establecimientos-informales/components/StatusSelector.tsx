import { STATUS_ESTABLECIMIENTO, STATUS_META, type StatusEstablecimiento } from '../model/establecimiento';

const TONE_CLASES: Record<string, { activo: string; inactivo: string }> = {
  warning: {
    activo: 'border-warning bg-warning/10 text-warning',
    inactivo: 'border-border text-fg-muted hover:border-warning/50 hover:text-warning',
  },
  info: {
    activo: 'border-info bg-info/10 text-info',
    inactivo: 'border-border text-fg-muted hover:border-info/50 hover:text-info',
  },
  success: {
    activo: 'border-success bg-success/10 text-success',
    inactivo: 'border-border text-fg-muted hover:border-success/50 hover:text-success',
  },
  danger: {
    activo: 'border-danger bg-danger/10 text-danger',
    inactivo: 'border-border text-fg-muted hover:border-danger/50 hover:text-danger',
  },
};

export function StatusSelector({
  status,
  onChange,
}: {
  status: StatusEstablecimiento;
  onChange: (s: StatusEstablecimiento) => void;
}) {
  return (
    <div className="grid gap-2">
      <span className="text-xs2 font-bold uppercase tracking-wider text-fg-subtle">
        Estado del establecimiento
      </span>
      <div className="grid grid-cols-2 gap-2">
        {STATUS_ESTABLECIMIENTO.map((s) => {
          const meta = STATUS_META[s];
          const clases = TONE_CLASES[meta.tone];
          return (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => onChange(s)}
              className={`rounded-control border px-3 py-2 text-left transition-colors ${
                status === s ? clases.activo : clases.inactivo
              }`}
            >
              <p className="text-sm font-semibold">{meta.label}</p>
              <p className="text-xs opacity-70">{meta.descripcion}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
