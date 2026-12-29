const ACEITE_LOGIN_KEY = 'soaco:termos-aceite-login'

export function markTermsAcceptedOnLogin() {
  sessionStorage.setItem(ACEITE_LOGIN_KEY, '1')
}

export function consumeTermsAcceptedOnLogin() {
  const accepted = sessionStorage.getItem(ACEITE_LOGIN_KEY) === '1'
  sessionStorage.removeItem(ACEITE_LOGIN_KEY)
  return accepted
}
