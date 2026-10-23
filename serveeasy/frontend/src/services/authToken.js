const tokenKey = 'serveease.accessToken'

export function getAccessToken() {
  return window.localStorage.getItem(tokenKey)
}

export function saveAccessToken(token) {
  window.localStorage.setItem(tokenKey, token)
}

export function clearAccessToken() {
  window.localStorage.removeItem(tokenKey)
}
