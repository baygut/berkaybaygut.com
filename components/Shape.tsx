type ShapeProps = {
  kind: 'circle' | 'square' | 'triangle' | 'ring';
  size?: number;
  className?: string;
};

const fills = {
  circle: 'bg-red rounded-full',
  square: 'bg-blue',
  ring: 'rounded-full border-[4px] border-ink',
} as const;

/** Decorative Bauhaus shape. Always hidden from assistive tech. */
export default function Shape({ kind, size = 18, className = '' }: ShapeProps) {
  if (kind === 'triangle') {
    return (
      <span
        aria-hidden="true"
        className={`inline-block h-0 w-0 border-solid border-x-transparent border-b-yellow ${className}`}
        style={{
          borderLeftWidth: size * 0.56,
          borderRightWidth: size * 0.56,
          borderBottomWidth: size,
        }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 ${fills[kind]} ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export function Logo() {
  return (
    <span aria-hidden="true" className="flex items-end gap-[3px]">
      <Shape kind="circle" size={12} />
      <Shape kind="square" size={12} />
      <Shape kind="triangle" size={12} />
    </span>
  );
}
