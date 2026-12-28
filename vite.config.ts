import { gzipSync } from 'node:zlib'
import { defineConfig, type Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import dsv from '@rollup/plugin-dsv'
import purgecss from '@fullhuman/postcss-purgecss'

// Ship the 200k-token vocabulary as compressed data, even on static hosts
// without HTTP compression. Vite resolves the URL for both relative and Pages builds.
function vocabulary(command: string): Plugin {
  const id = 'virtual:tokenizer-vocabulary'
  return {
    name: 'tokenizer-vocabulary',
    resolveId(source) {
      if (source === id) return '\0' + id
    },
    async load(source) {
      if (source !== '\0' + id) return
      if (command === 'serve') return 'export default null'
      const { default: ranks } = await import('gpt-tokenizer/bpeRanks/o200k_base')
      const asset = this.emitFile({
        type: 'asset',
        name: 'o200k_base.bin',
        source: gzipSync(JSON.stringify(ranks))
      })
      return `export default import.meta.ROLLUP_FILE_URL_${asset}`
    }
  }
}

export default defineConfig(({ command }) => {
  const plugins = [svelte(), dsv(), vocabulary(command)]
  // Only run PurgeCSS in production builds
  if (command === 'build') {
    return {
      plugins,
      css: {
        postcss: {
          plugins: [
            purgecss({
              content: [
                './index.html',
                './src/**/*.{svelte,js,ts}',
                './node_modules/svelte-fa/dist/*.svelte'
              ],
              safelist: [
                'pre',
                'code',
                /^svelte-/,
                'svelte-fa',
                'svelte-fa-base',
                'svelte-fa-fw',
                'svelte-fa-layers',
                'svelte-fa-layers-text',
                'svelte-fa-pull-left',
                'svelte-fa-pull-right',
                'svelte-fa-size-lg',
                'svelte-fa-size-sm',
                'svelte-fa-size-xs',
                'pulse',
                'spin'
              ]
            })
          ]
        }
      },
      base: './'
    }
  } else {
    return {
      plugins,
      server: {
        allowedHosts: true
      },
      preview: {
        allowedHosts: true
      }
    }
  }
})
