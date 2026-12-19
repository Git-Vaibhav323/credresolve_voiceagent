export function ThinkingDots({ color = '#8b5cf6', size = 5 }) {
  return (
    <span className="inline-flex items-center gap-[3px] ml-1">
      {[0, 1, 2].map(i => (
        <span
          key={i}
          className="thinking-dot rounded-full inline-block"
          style={{ width: size, height: size, backgroundColor: color }}
        />
      ))}
    </span>
  )
}
