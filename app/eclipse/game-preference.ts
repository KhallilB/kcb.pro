const preferenceCookie = 'game_choice'

export function allowsScoreStorage(cookies: string) {
  const choice = cookieValue(cookies, preferenceCookie)
  return choice === 'scores' || choice === 'share'
}

export function allowsGameEvents(cookies: string) {
  return cookieValue(cookies, preferenceCookie) === 'share'
}

export function cookieValue(cookies: string, name: string) {
  return cookies
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(name + '='))
    ?.slice(name.length + 1)
}
