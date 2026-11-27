/**
 * ============================================================================
 * KIT UI BENTO SIK-REP
 * ============================================================================
 * Tata letak modular berbentuk ubin (tile) dengan ukuran bervariasi.
 * Mobile-first: 2 kolom di HP & tablet, 4 kolom di laptop (lg), 6 kolom di layar lebar (2xl).
 *
 * Ukuran ubin (size):
 *   "xs"   : 1 kolom di semua layar (ubin statistik kecil)
 *   "sm"   : 1 kolom HP, 2 kolom laptop
 *   "md"   : 2 kolom HP, 2 laptop, 3 layar lebar (setengah layar)
 *   "lg"   : 2 kolom HP, 4 laptop, 4 layar lebar
 *   "side" : 2 kolom HP, 4 laptop, 2 layar lebar (ubin samping)
 *   "full" : selebar grid
 */
import React from "react";
import Link from "next/link";

export type TileSize = "xs" | "sm" | "md" | "lg" | "side" | "full";
export type TileRows = 1 | 2 | 3;
export type TileTone =
  | "default"
  | "primary"
  | "dark"
  | "accent"
  | "green"
  | "red"
  | "soft"
  | "greenSoft"
  | "redSoft"
  | "accentSoft";

export type ActionVariant = "primary" | "accent" | "green" | "red" | "ghost";
export type IconComponent = React.ComponentType<{ className?: string }>;

const UKURAN: Record<TileSize, string> = {
  xs: "col-span-1",
  sm: "col-span-1 lg:col-span-2",
  md: "col-span-2 lg:col-span-2 2xl:col-span-3",
  lg: "col-span-2 lg:col-span-4 2xl:col-span-4",
  side: "col-span-2 lg:col-span-4 2xl:col-span-2",
  full: "col-span-2 lg:col-span-4 2xl:col-span-6",
};

const BARIS: Record<TileRows, string> = {
  1: "",
  2: "lg:row-span-2",
  3: "lg:row-span-3",
};

const NADA: Record<TileTone, string> = {
  default: "bg-white border border-papua-primary/10 text-papua-primary",
  primary: "bg-papua-primary text-white border border-papua-primary-dark",
  dark: "bg-papua-primary-dark text-white border border-black/20",
  accent: "bg-papua-accent text-papua-primary-dark border border-papua-accent-dark/30",
  green: "bg-papua-green text-white border border-papua-green-dark",
  red: "bg-papua-red text-white border border-papua-red-dark",
  soft: "bg-[#F5EFE6] text-papua-primary border border-papua-primary/10",
  greenSoft: "bg-papua-green/10 text-papua-green-dark border border-papua-green/25",
  redSoft: "bg-papua-red/10 text-papua-red-dark border border-papua-red/25",
  accentSoft: "bg-papua-accent/15 text-papua-primary-dark border border-papua-accent/40",
};

const BERPOLA = new Set<TileTone>(["primary", "dark", "green", "red"]);

export interface BentoGridProps {
  children: React.ReactNode;
  className?: string;
}

export function BentoGrid({ children, className = "" }: BentoGridProps) {
  return (
    <div
      className={`grid grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6 gap-2 sm:gap-3 md:gap-4 auto-rows-auto ${className}`}
    >
      {children}
    </div>
  );
}

export interface TileProps {
  size?: TileSize;
  rows?: TileRows;
  tone?: TileTone;
  className?: string;
  padded?: boolean;
  children: React.ReactNode;
  href?: string;
  onClick?: () => void;
  as?: React.ElementType;
}

export function Tile({
  size = "md",
  rows = 1,
  tone = "default",
  className = "",
  padded = true,
  children,
  href,
  onClick,
  as,
}: TileProps) {
  const kelas = `relative overflow-hidden rounded-2xl md:rounded-3xl shadow-sm ${UKURAN[size] || UKURAN.md} ${BARIS[rows] || ""} ${NADA[tone] || NADA.default} ${padded ? "p-3 sm:p-4 md:p-5" : ""} ${href || onClick ? "transition-transform active:scale-[0.98] hover:shadow-md cursor-pointer" : ""} ${className}`;
  const isi = (
    <>
      {BERPOLA.has(tone) && (
        <div
          className="absolute inset-0 bg-papua-pattern text-white pointer-events-none"
          aria-hidden="true"
        />
      )}
      <div className="relative h-full">{children}</div>
    </>
  );
  if (href) {
    return (
      <Link href={href} className={`block ${kelas}`}>
        {isi}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`text-left w-full ${kelas}`}>
        {isi}
      </button>
    );
  }
  const Komponen = as || "div";
  return <Komponen className={kelas}>{isi}</Komponen>;
}

export interface TileHeaderProps {
  icon?: IconComponent;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function TileHeader({
  icon: Icon,
  title,
  subtitle,
  action,
  className = "",
}: TileHeaderProps) {
  return (
    <div className={`flex items-start justify-between gap-2 md:gap-3 mb-2 md:mb-3 ${className}`}>
      <div className="flex items-center gap-2 md:gap-2.5 min-w-0">
        {Icon && (
          <span className="shrink-0 grid place-items-center w-7 h-7 md:w-9 md:h-9 rounded-xl md:rounded-2xl bg-current/10">
            <Icon className="w-4 h-4 md:w-[18px] md:h-[18px]" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-sans font-bold text-[13px] md:text-[15px] leading-snug break-words">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] md:text-xs opacity-70 leading-snug mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export interface StatTileProps {
  label: string;
  value: React.ReactNode;
  icon?: IconComponent;
  hint?: React.ReactNode;
  tone?: TileTone;
  size?: TileSize;
  rows?: TileRows;
  loading?: boolean;
  href?: string;
  onClick?: () => void;
  active?: boolean;
  className?: string;
}

/** Ubin angka ringkas: label kecil di atas, nilai besar, keterangan opsional */
export function StatTile({
  label,
  value,
  icon: Icon,
  hint,
  tone = "default",
  size = "xs",
  rows = 1,
  loading = false,
  href,
  onClick,
  active = false,
  className = "",
}: StatTileProps) {
  const valueText = typeof value === "string" || typeof value === "number" ? String(value) : "";
  const activeRing = active ? "ring-2 ring-papua-accent shadow-md" : "";
  const valueSizeClass =
    valueText.length > 13
      ? "text-[13px] sm:text-base md:text-xl"
      : valueText.length > 8
        ? "text-sm sm:text-lg md:text-xl"
        : "text-lg sm:text-xl md:text-2xl";

  return (
    <Tile
      size={size}
      rows={rows}
      tone={tone}
      href={href}
      onClick={onClick}
      className={`flex flex-col !p-2.5 sm:!p-3.5 md:!p-4 ${activeRing} ${className}`}
    >
      <div className="flex flex-col h-full justify-between gap-1.5 md:gap-2.5">
        <div className="flex items-start justify-between gap-1.5">
          <span className="text-[9.5px] sm:text-[10.5px] md:text-[11px] font-bold uppercase tracking-wide opacity-75 leading-tight break-words">
            {label}
          </span>
          {Icon && <Icon className="w-4 h-4 md:w-5 md:h-5 opacity-65 shrink-0" />}
        </div>
        <div>
          {loading ? (
            <div className="h-6 w-3/4 rounded-lg bg-current/15 animate-pulse" />
          ) : (
            <p
              className={`${valueSizeClass} font-extrabold tracking-tight leading-tight tabular-nums break-words`}
            >
              {value}
            </p>
          )}
          {hint && (
            <p className="text-[10px] md:text-[11px] opacity-70 mt-0.5 leading-tight break-words">
              {hint}
            </p>
          )}
        </div>
      </div>
    </Tile>
  );
}

export interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: IconComponent;
  actions?: React.ReactNode;
  className?: string;
}

/** Judul halaman ringkas (mobile-first) dengan aksi yang bisa digeser horizontal di HP */
export function PageHeader({
  title,
  subtitle,
  icon: Icon,
  actions,
  className = "",
}: PageHeaderProps) {
  return (
    <div className={`mb-3 md:mb-5 print:hidden ${className}`}>
      <div className="flex items-center gap-2.5 md:gap-3">
        {Icon && (
          <span className="hidden md:grid shrink-0 place-items-center w-10 h-10 rounded-2xl bg-papua-primary text-papua-accent">
            <Icon className="w-5 h-5" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-base sm:text-xl md:text-2xl font-bold text-papua-primary leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[11px] sm:text-xs md:text-sm text-papua-primary/65 mt-0.5 leading-snug">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && (
        <div className="mt-2.5 -mx-2.5 px-2.5 sm:-mx-4 sm:px-4 md:mx-0 md:px-0 flex gap-1.5 md:gap-2 overflow-x-auto scrollbar-hide md:flex-wrap">
          {actions}
        </div>
      )}
    </div>
  );
}

const VARIAN_TOMBOL: Record<ActionVariant, string> = {
  primary: "bg-papua-primary text-white hover:bg-papua-primary-light",
  accent: "bg-papua-accent text-papua-primary-dark hover:bg-papua-accent-dark hover:text-white",
  green: "bg-papua-green text-white hover:bg-papua-green-dark",
  red: "bg-papua-red text-white hover:bg-papua-red-dark",
  ghost: "bg-white text-papua-primary border border-papua-primary/15 hover:bg-papua-primary/5",
};

export interface ActionChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconComponent;
  children: React.ReactNode;
  variant?: ActionVariant;
  href?: string;
  className?: string;
}

/** Tombol pil (chip) untuk baris aksi */
export function ActionChip({
  icon: Icon,
  children,
  variant = "ghost",
  href,
  className = "",
  ...props
}: ActionChipProps) {
  const kelas = `shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 md:px-3.5 md:py-2 rounded-full text-xs md:text-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-50 ${VARIAN_TOMBOL[variant] || VARIAN_TOMBOL.ghost} ${className}`;

  if (href) {
    return (
      <Link href={href} className={kelas}>
        {Icon && <Icon className="w-3.5 h-3.5 md:w-4 md:h-4" />}
        {children}
      </Link>
    );
  }

  return (
    <button type="button" className={kelas} {...props}>
      {Icon && <Icon className="w-3.5 h-3.5 md:w-4 md:h-4" />}
      {children}
    </button>
  );
}

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
}

export interface SegmentedProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  className?: string;
}

/** Pilihan segmen (mis. Bulanan/Tahunan/Semua) */
export function Segmented<T extends string = string>({
  value,
  onChange,
  options,
  className = "",
}: SegmentedProps<T>) {
  return (
    <div
      className={`inline-flex p-0.5 md:p-1 rounded-xl md:rounded-2xl bg-papua-primary/5 border border-papua-primary/10 overflow-x-auto scrollbar-hide max-w-full ${className}`}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`px-2.5 py-1 md:px-3 md:py-1.5 rounded-lg md:rounded-xl text-[11px] md:text-xs font-bold whitespace-nowrap transition-colors ${
            value === o.value
              ? "bg-white text-papua-primary shadow-sm"
              : "text-papua-primary/60 hover:text-papua-primary"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const inputKelas =
  "w-full rounded-xl md:rounded-2xl border border-papua-primary/15 bg-white px-3 py-2 md:px-4 md:py-2.5 text-xs md:text-sm text-papua-primary outline-none focus:border-papua-accent focus:ring-2 focus:ring-papua-accent/40 placeholder:text-papua-primary/40";

export const selectKelas =
  "rounded-xl md:rounded-2xl border border-papua-primary/15 bg-white px-2.5 py-2 md:px-3 md:py-2.5 text-xs md:text-sm font-semibold text-papua-primary outline-none focus:border-papua-accent focus:ring-2 focus:ring-papua-accent/40";

export interface FieldProps {
  label: React.ReactNode;
  children: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
}

export function Field({ label, children, hint, className = "" }: FieldProps) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="text-[10.5px] md:text-xs font-bold uppercase tracking-wide text-papua-primary/70">
        {label}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-papua-primary/60">{hint}</span>}
    </label>
  );
}

export interface EmptyStateProps {
  icon?: IconComponent;
  title: React.ReactNode;
  children?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-6 md:py-10 px-3 text-papua-primary/60">
      {Icon && <Icon className="w-8 h-8 md:w-10 md:h-10 mb-2 md:mb-3 opacity-40" />}
      <p className="text-xs md:text-sm font-semibold text-papua-primary/80">{title}</p>
      {children && <div className="text-[11px] md:text-sm mt-1">{children}</div>}
    </div>
  );
}

export interface LoadingTileProps {
  size?: TileSize;
  text?: string;
}

export function LoadingTile({ size = "full", text = "Memuat data..." }: LoadingTileProps) {
  return (
    <Tile size={size} className="flex items-center justify-center min-h-28 md:min-h-40">
      <div className="flex flex-col items-center gap-2.5 text-papua-primary/60 text-xs md:text-sm">
        <div className="w-7 h-7 md:w-9 md:h-9 border-4 border-papua-accent/30 border-t-papua-accent rounded-full animate-spin" />
        {text}
      </div>
    </Tile>
  );
}

export interface StatusBannerProps {
  status: { type?: "success" | "error" | "info"; message: string } | null;
  onClose?: () => void;
}

/** Banner status (sukses / galat / info) */
export function StatusBanner({ status, onClose }: StatusBannerProps) {
  if (!status?.message) return null;
  const nada =
    status.type === "error"
      ? "bg-papua-red/10 border-papua-red/30 text-papua-red-dark"
      : status.type === "success"
        ? "bg-papua-green/10 border-papua-green/30 text-papua-green-dark"
        : "bg-papua-accent/15 border-papua-accent/40 text-papua-primary";
  return (
    <div
      className={`mb-3 rounded-xl md:rounded-2xl border px-3 py-2.5 md:px-4 md:py-3 text-xs md:text-sm font-medium flex items-start gap-2.5 ${nada}`}
      role="status"
    >
      <span className="flex-1">{status.message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="opacity-60 hover:opacity-100"
          aria-label="Tutup"
        >
          ✕
        </button>
      )}
    </div>
  );
}

/* ============================================================================
 * DAFTAR KARTU SERAGAM (CardList & ListCard)
 * ============================================================================ */

export interface CardListProps {
  children: React.ReactNode;
  columns?: 1 | 2 | 3;
  className?: string;
}

const KOLOM_KARTU: Record<1 | 2 | 3, string> = {
  1: "grid grid-cols-1 gap-2 md:gap-3",
  2: "grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3.5",
  3: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 md:gap-3.5",
};

/** Wadah daftar kartu dengan jarak & kolom seragam di semua halaman */
export function CardList({ children, columns = 1, className = "" }: CardListProps) {
  return <div className={`${KOLOM_KARTU[columns]} ${className}`}>{children}</div>;
}

const NADA_KARTU: Record<
  "default" | "soft" | "greenSoft" | "redSoft" | "accentSoft",
  string
> = {
  default: "bg-white border-papua-primary/10 text-papua-primary",
  soft: "bg-[#FAF7F2] border-papua-primary/10 text-papua-primary hover:bg-white",
  greenSoft: "bg-papua-green/5 border-papua-green/25 text-papua-primary",
  redSoft: "bg-papua-red/5 border-papua-red/25 text-papua-primary",
  accentSoft: "bg-papua-accent/10 border-papua-accent/35 text-papua-primary",
};

export interface ListCardProps extends React.HTMLAttributes<HTMLElement> {
  tone?: "default" | "soft" | "greenSoft" | "redSoft" | "accentSoft";
  padded?: boolean;
  active?: boolean;
  as?: "article" | "div";
  children: React.ReactNode;
}

/** Item kartu seragam untuk daftar tamu, kamar, staf, saluran OTA, dll. */
export function ListCard({
  tone = "soft",
  padded = true,
  active = false,
  as = "article",
  className = "",
  children,
  ...props
}: ListCardProps) {
  const Komponen = as;
  return (
    <Komponen
      className={`rounded-xl md:rounded-2xl border shadow-xs transition-all duration-200 ${NADA_KARTU[tone]} ${padded ? "p-2.5 sm:p-3.5 md:p-4" : ""} ${active ? "ring-2 ring-papua-accent" : ""} ${className}`}
      {...props}
    >
      {children}
    </Komponen>
  );
}

export interface ListCardHeaderProps {
  avatar?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}

export function ListCardHeader({
  avatar,
  title,
  subtitle,
  badge,
  className = "",
}: ListCardHeaderProps) {
  return (
    <div className={`flex items-start justify-between gap-2 ${className}`}>
      <div className="flex items-center gap-2 md:gap-2.5 min-w-0">
        {avatar && (
          <div className="w-7 h-7 md:w-9 md:h-9 rounded-lg md:rounded-xl bg-papua-primary/10 text-papua-primary font-extrabold text-xs md:text-sm flex items-center justify-center shrink-0">
            {avatar}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-xs md:text-sm font-bold text-papua-primary leading-snug break-words">
            {title}
          </h3>
          {subtitle && (
            <div className="text-[11px] md:text-xs text-papua-primary/65 mt-0.5 leading-snug">
              {subtitle}
            </div>
          )}
        </div>
      </div>
      {badge && <div className="shrink-0">{badge}</div>}
    </div>
  );
}

export function ListCardActions({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-1.5 pt-2 mt-2 md:pt-3 md:mt-3 border-t border-papua-primary/10 flex-wrap ${className}`}
    >
      {children}
    </div>
  );
}
