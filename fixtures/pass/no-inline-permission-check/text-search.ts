export function matches(name: string, term: string, words: string[]) {
  return name.includes(term) || words.includes(term)
}
