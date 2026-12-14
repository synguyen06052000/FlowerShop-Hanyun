/** Lớp dùng lại cho trang khách, theo mockup. */
export const container = "mx-auto w-full max-w-6xl px-4 lg:px-6";

const pill =
  "inline-flex items-center justify-center gap-1 rounded-full px-6 py-3 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-60";

export const btnPrimary = `${pill} bg-primary text-primary-foreground hover:bg-primary-hover`;
export const btnAccent = `${pill} bg-link text-white hover:bg-link/85`;
export const btnOutline = `${pill} border border-border bg-card hover:bg-muted`;
