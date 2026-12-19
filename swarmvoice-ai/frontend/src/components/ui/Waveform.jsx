/** Animated audio waveform bars shown when an agent is speaking. */
export function Waveform({ active = false, color = '#3b82f6', bars = 8 }) {
  if (!active) {
    return (
      <div className="flex items-center gap-0.5 h-6">
        {Array.from({ length: bars }).map((_, i) => (
          <div
            key={i}
            className="w-1 rounded-full opacity-30"
            style={{ height: '4px', backgroundColor: color }}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-0.5 h-6">
      {Array.from({ length: bars }).map((_, i) => (
        <div
          key={i}
          className="waveform-bar w-1 rounded-full"
          style={{
            height: `${Math.random() * 16 + 8}px`,
            backgroundColor: color,
            animationDelay: `${i * 0.1}s`,
          }}
        />
      ))}
    </div>
  )
}
