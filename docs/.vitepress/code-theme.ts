import type { ThemeRegistration } from 'shiki'

/** Code colors for the dark theme, for every language in the docs. */
export const codeTheme = {
  name: 'el-dark',
  type: 'dark',
  colors: { 'editor.background': '#080c14', 'editor.foreground': '#e2e9f4' },
  tokenColors: [
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: '#76839a' } },
    { scope: ['keyword', 'keyword.operator.el', 'storage'], settings: { foreground: '#8fb4ff' } },
    { scope: ['string', 'constant.character.escape'], settings: { foreground: '#c9e8b4' } },
    { scope: ['constant.other.atom', 'support.type.property-name', 'variable.other.key'], settings: { foreground: '#ff9d6e' } },
    { scope: ['constant.numeric', 'constant.language'], settings: { foreground: '#ffd58a' } },
    { scope: ['entity.name', 'keyword.type', 'support.class', 'support.type'], settings: { foreground: '#9fe3e0' } },
  ],
} satisfies ThemeRegistration
