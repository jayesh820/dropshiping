// ============================================
// Badge Component
// ============================================
// Small labels for product status: "20% OFF", "NEW", "SOLD OUT".
// API frozen. Rendered as soft right-rounded ribbons that sit flush to the
// left edge of a product image (the Giva pattern in the client references).
// ============================================

type BadgeVariant = "sale" | "new" | "info" | "soldout";

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  sale: "bg-volt text-surface",
  new: "bg-blush text-volt-strong",
  info: "border border-line bg-surface text-muted",
  soldout: "bg-paper/80 text-surface backdrop-blur-sm",
};

export default function Badge({
  variant = "info",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-block rounded-r-md px-2 py-[3px] text-[10px] font-semibold uppercase tracking-[0.12em] ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
