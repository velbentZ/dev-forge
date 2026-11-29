export type NamingCaseId = 'camel' | 'pascal' | 'snake' | 'screamingSnake' | 'kebab' | 'dot' | 'title'

export interface CaseConversionItem {
  id: NamingCaseId
  label: string
  value: string
}

const CASES: ReadonlyArray<Omit<CaseConversionItem, 'value'>> = [
  { id: 'camel', label: 'camelCase' },
  { id: 'pascal', label: 'PascalCase' },
  { id: 'snake', label: 'snake_case' },
  { id: 'screamingSnake', label: 'SCREAMING_SNAKE_CASE' },
  { id: 'kebab', label: 'kebab-case' },
  { id: 'dot', label: 'dot.case' },
  { id: 'title', label: 'Title Case' },
]

export function tokenizeIdentifier(input: string): string[] {
  const words = input
    .replace(/([\p{Lu}\p{Lt}]\p{M}*)(?=[\p{Lu}\p{Lt}]\p{M}*\p{Ll})/gu, '$1 ')
    .replace(/(\p{Ll}\p{M}*)(?=[\p{Lu}\p{Lt}])/gu, '$1 ')

  return words.match(/(?:\p{L}\p{M}*)+|\p{N}+/gu) ?? []
}

function capitalize(word: string): string {
  return word.replace(/^./u, first => first.toUpperCase())
}

function formatWords(words: string[], target: NamingCaseId): string {
  switch (target) {
    case 'camel':
      return words.map((word, index) => index === 0 ? word : capitalize(word)).join('')
    case 'pascal':
      return words.map(capitalize).join('')
    case 'snake':
      return words.join('_')
    case 'screamingSnake':
      return words.join('_').toUpperCase()
    case 'kebab':
      return words.join('-')
    case 'dot':
      return words.join('.')
    case 'title':
      return words.map(capitalize).join(' ')
  }
}

function prepareLines(input: string): Array<string | string[]> {
  return input.split(/(\r\n|\r|\n)/).map((part, index) =>
    index % 2 === 0 ? tokenizeIdentifier(part).map(word => word.toLowerCase()) : part,
  )
}

function formatLines(lines: Array<string | string[]>, target: NamingCaseId): string {
  return lines.map(line => typeof line === 'string' ? line : formatWords(line, target)).join('')
}

export function convertCase(input: string, target: NamingCaseId): string {
  return formatLines(prepareLines(input), target)
}

export function convertAllCases(input: string): CaseConversionItem[] {
  const lines = prepareLines(input)
  return CASES.map(item => ({ ...item, value: formatLines(lines, item.id) }))
}
