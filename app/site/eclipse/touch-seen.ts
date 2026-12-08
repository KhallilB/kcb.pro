// In memory only, so it lasts the page session and touches no storage.
let seen = false

export const touchSeen = () => seen
export const markTouchSeen = () => {
  seen = true
}
export const forgetTouch = () => {
  seen = false
}
