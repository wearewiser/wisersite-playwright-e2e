/** `count` distinct words ("word0 word1 …") to type into a brief or guide: fixed test input. */
export function fillerWords(count: number): string {
  return Array.from({ length: count }, (_, index) => `word${index}`).join(' ');
}

/** A title no other generation has, so the test can find its own log row. */
export function uniqueGenerationTitle(prefix: string, now: Date = new Date()): string {
  return `${prefix} ${now.toISOString()}`;
}
