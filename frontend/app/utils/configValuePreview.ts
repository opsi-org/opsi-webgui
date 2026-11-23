const CONFIG_VALUE_PREVIEW_LENGTH = 80

export function formatConfigValuePreview(value: string): string {
  const newlineIndex = value.search(/[\r\n]/)
  const hasLineBreak = newlineIndex !== -1
  const firstLine = (hasLineBreak ? value.slice(0, newlineIndex) : value).replace(/\s+/g, ' ').trim()
  const characters = Array.from(firstLine)

  if (hasLineBreak || characters.length > CONFIG_VALUE_PREVIEW_LENGTH) {
    return `${characters.slice(0, CONFIG_VALUE_PREVIEW_LENGTH - 1).join('')}…`
  }

  return firstLine
}
