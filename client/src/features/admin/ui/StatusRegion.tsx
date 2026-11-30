interface StatusRegionProps {
  message: string;
  // For text that is already visible somewhere else, such as the title of the screen.
  visuallyHidden?: boolean;
}

// Polite announcements: success notices and screen changes. The region is always on the page, even
// when empty, because screen readers only announce changes inside one that already exists.
export function StatusRegion({ message, visuallyHidden = false }: StatusRegionProps) {
  return (
    <div role="status" className={visuallyHidden ? 'sr-only' : undefined}>
      {message &&
        (visuallyHidden ? (
          message
        ) : (
          <p className="m-0 rounded-xl border border-success bg-success-soft p-4 text-base text-success">
            {message}
          </p>
        ))}
    </div>
  );
}
