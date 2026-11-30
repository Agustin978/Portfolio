const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// Only the fields that differ from the record the form was opened with. It compares the validated
// values, not what was typed, so an extra space at the end is not a change. And since untouched
// fields are never sent, a save cannot undo what another tab changed in them.
export function changedFields<Values extends object>(
  saved: Values,
  values: Values,
): Partial<Values> {
  const keys = Object.keys(values) as (keyof Values)[];
  return Object.fromEntries(
    keys.filter((key) => !same(saved[key], values[key])).map((key) => [key, values[key]]),
  ) as Partial<Values>;
}

// Creates when there is no record yet. If nothing changed it sends nothing, since the API rejects
// an empty PATCH, and returns the same record: that is how the caller can tell.
export async function saveChanges<Values extends object, Row extends Values>(
  row: Row | null,
  values: Values,
  api: {
    create: (values: Values) => Promise<Row>;
    update: (row: Row, changes: Partial<Values>) => Promise<Row>;
  },
): Promise<Row> {
  if (!row) return api.create(values);
  const changes = changedFields<Values>(row, values);
  return Object.keys(changes).length === 0 ? row : api.update(row, changes);
}
