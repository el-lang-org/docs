import { defineConfig } from 'vitepress'
import { codeTheme } from './code-theme'
import { elLanguage } from './el-grammar'
import { examplePaths } from './example-paths'

export default defineConfig({
  title: 'EL — A Small Systems Programming Language',
  description: 'A small, statically typed, garbage-collected systems programming language',
  lang: 'en-US',
  cleanUrls: true,
  appearance: 'force-dark',
  scrollOffset: 86,
  head: [
    ['meta', { name: 'theme-color', content: '#020306' }],
  ],
  // Text would move when the fonts arrive after it.
  transformHead: ({ assets }) => assets
    .filter((asset) => asset.endsWith('.woff2') && /host-grotesk|m-plus-1-code/.test(asset))
    .map((href) => ['link', { rel: 'preload', href, as: 'font', type: 'font/woff2', crossorigin: '' }]),
  markdown: {
    languages: [elLanguage],
    theme: codeTheme,
    config: examplePaths,
    // For the outline in the sidebar.
    headers: { level: [2, 3] },
  },
  themeConfig: {
    nav: [
      { text: 'Getting Started', link: '/getting-started/' },
      { text: 'Standard Library', link: '/std/' },
      { text: 'Packages', link: '/packages/tui' },
      { text: 'Contributing', link: '/contributing/' },
    ],
    sidebar: {
      '/getting-started/': [
        {
          text: 'Getting Started',
          items: [
            { text: 'Introduction', link: '/getting-started/' },
            { text: 'Basic types', link: '/getting-started/basic-types' },
            { text: 'Lists and tuples', link: '/getting-started/lists-and-tuples' },
            { text: 'Pattern matching', link: '/getting-started/pattern-matching' },
            { text: 'Conditionals and loops', link: '/getting-started/control-flow' },
            { text: 'Strings, bytes, and bitstrings', link: '/getting-started/text' },
            { text: 'Maps', link: '/getting-started/maps' },
            { text: 'Modules and functions', link: '/getting-started/modules-and-functions' },
            { text: 'Structs', link: '/getting-started/structs' },
            { text: 'Unions and Type Aliases', link: '/getting-started/unions' },
            { text: 'Enumerables', link: '/getting-started/enumerables' },
            { text: 'Operators', link: '/getting-started/operators' },
            { text: 'Protocols', link: '/getting-started/protocols' },
            { text: 'IO and the file system', link: '/getting-started/io-and-the-file-system' },
            { text: 'Actors and tasks', link: '/getting-started/concurrency' },
            { text: 'Dependencies', link: '/getting-started/dependencies' },
            { text: 'Terminal UIs', link: '/getting-started/terminal-uis' },
            { text: 'CLI reference', link: '/getting-started/cli' },
            { text: 'Neovim setup', link: '/getting-started/neovim' },
          ],
        },
      ],
      '/std/': [
        {
          text: 'Standard Library',
          items: [
            { text: 'Overview', link: '/std/' },
            { text: 'Actor', link: '/std/actor' },
            { text: 'ANSI', link: '/std/ansi' },
            { text: 'Array', link: '/std/array' },
            { text: 'Assert', link: '/std/assert' },
            { text: 'Bits', link: '/std/bits' },
            { text: 'Buffer', link: '/std/buffer' },
            { text: 'Bytes', link: '/std/bytes' },
            { text: 'Enum', link: '/std/enum' },
            { text: 'File', link: '/std/file' },
            { text: 'Float', link: '/std/float' },
            { text: 'Format', link: '/std/format' },
            { text: 'Heap', link: '/std/heap' },
            { text: 'Http', link: '/std/http' },
            { text: 'Integer', link: '/std/integer' },
            { text: 'IO', link: '/std/io' },
            { text: 'JSON', link: '/std/json' },
            { text: 'List', link: '/std/list' },
            { text: 'Log', link: '/std/log' },
            { text: 'Mailbox', link: '/std/mailbox' },
            { text: 'Map', link: '/std/map' },
            { text: 'Math', link: '/std/math' },
            { text: 'Native FFI', link: '/std/ffi' },
            { text: 'Net', link: '/std/net' },
            { text: 'Numeric conversions', link: '/std/numeric' },
            { text: 'OS', link: '/std/os' },
            { text: 'Path', link: '/std/path' },
            { text: 'Process', link: '/std/process' },
            { text: 'Property', link: '/std/property' },
            { text: 'Queue', link: '/std/queue' },
            { text: 'Random', link: '/std/random' },
            { text: 'Reader', link: '/std/reader' },
            { text: 'Record', link: '/std/record' },
            { text: 'Rune', link: '/std/rune' },
            { text: 'Runtime', link: '/std/runtime' },
            { text: 'Set', link: '/std/set' },
            { text: 'Show', link: '/std/show' },
            { text: 'Slice', link: '/std/slice' },
            { text: 'String', link: '/std/string' },
            { text: 'Subprocess', link: '/std/subprocess' },
            { text: 'Supervisor', link: '/std/supervisor' },
            { text: 'Task', link: '/std/task' },
            { text: 'Term', link: '/std/term' },
            { text: 'Time', link: '/std/time' },
            { text: 'Writer', link: '/std/writer' },
            { text: 'Xml', link: '/std/xml' },
          ],
        },
      ],
      '/packages/': [
        {
          text: 'Packages',
          items: [
            { text: 'Tui', link: '/packages/tui' },
            { text: 'Build a terminal UI', link: '/getting-started/terminal-uis' },
          ],
        },
      ],
      '/contributing/': [
        {
          text: 'Contributing',
          items: [
            { text: 'Overview', link: '/contributing/' },
            { text: 'Building from Source', link: '/contributing/building' },
            { text: 'Compiler Architecture', link: '/contributing/architecture' },
          ],
        },
      ],
    },
    search: {
      provider: 'local',
    },
  },
})
