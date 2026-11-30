import { strings } from '../strings';

export function Brand() {
  return (
    <p className="m-0 flex min-h-11 items-center gap-2.5 text-base font-semibold">
      <span aria-hidden="true" className="size-2.5 rounded-full bg-accent" />
      {strings.panel}
    </p>
  );
}
