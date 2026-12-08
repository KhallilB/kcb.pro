export function part<T extends Element = HTMLElement>(
  parent: Element,
  name: string
): T {
  return parent.querySelector<T>(`[data-part="${name}"]`)!
}

export function style(node: HTMLElement, key: string, value: string | number) {
  const text = String(value)
  if (node.style.getPropertyValue(key) !== text)
    node.style.setProperty(key, text)
}
