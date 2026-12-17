/** The visible label of the option with this value, from a `{ value, label }` options constant. */
export function optionLabel<V extends string>(
  options: readonly { value: V; label: string }[],
  value: V,
): string {
  const option = options.find((candidate) => candidate.value === value);
  if (!option) throw new Error(`No option with value "${value}"`);
  return option.label;
}
