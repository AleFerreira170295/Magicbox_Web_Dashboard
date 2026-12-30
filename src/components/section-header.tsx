interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

/**
 * Encabezado de página DS 2.0: la misma tarjeta con degradé y formas de color
 * que el portal de gestión. Es el único título de la pantalla.
 */
export function SectionHeader({ eyebrow, title, description, actions }: SectionHeaderProps) {
  return (
    <div className="mb-hero flex min-w-0 flex-col gap-5 px-6 py-6 sm:flex-row sm:items-center sm:justify-between md:px-8 md:py-7">
      <div className="min-w-0 max-w-3xl">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 text-[1.75rem] font-bold leading-tight tracking-[-0.02em] text-foreground sm:text-[2rem]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-[15px] leading-6 text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="relative flex min-w-0 flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  );
}
