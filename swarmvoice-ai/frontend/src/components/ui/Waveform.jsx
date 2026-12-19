export function Waveform({ active = false, color = '#3b82f6', bars = 9 }) {
  return (
    <div className="flex items-center justify-center gap-[3px]" style={{ height: 28 }}>
      {Array.from({ length: bars }).map((_, i) => (
        <div
          key={i}
          className={active ? 'waveform-bar' : ''}
          style={{
            width: 3,
            height: active ? undefined : 4,
            minHeight: active ? 4 : undefined,
            maxHeight: active ? 24 : undefined,
            borderRadius: 99,
            backgroundColor: color,
            opacity: active ? 0.9 : 0.2,
            transformOrigin: 'center',
          }}
        />
      ))}
    </div>
  )
}
