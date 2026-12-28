export function canCancel(held: string[]) {
  return held.includes('order:cancel')
}
