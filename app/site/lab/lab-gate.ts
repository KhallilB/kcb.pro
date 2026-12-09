export const TOUCH_LAB_PATH = '/__touch-lab'

export function isTouchLabEnabled(
  flag: string | undefined = import.meta.env.VITE_TOUCH_LAB
): boolean {
  return flag === '1'
}
