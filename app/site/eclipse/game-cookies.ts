export function readGameCookies() {
  try {
    return document.cookie
  } catch {
    return ''
  }
}
