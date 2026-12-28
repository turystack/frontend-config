import { PERMISSION } from './permission'

export function canRemove(held: string[]) {
  return held.includes(PERMISSION.console.member.remove)
}
