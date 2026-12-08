import { existsSync, readdirSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

const read = (path: string) => readFileSync(path, 'utf8').trim()

/** Vite's own `build.license` misses libraries in web workers and those prebundled in MapLibre. */
export function licenses(): Plugin {
  return {
    name: 'licenses',
    apply: 'build',
    generateBundle() {
      const apache = read('node_modules/web-worker/LICENSE')
      // These packages come without a license file.
      const missing: Record<string, string> = {
        lerc: `Copyright Esri\n\n${apache}`,
        'murmurhash-js': read('node_modules/murmurhash-js/README.md'),
      }
      const { packages } = JSON.parse(read('package-lock.json'))
      const texts = Object.keys(packages)
        .filter((path) => path && !packages[path].dev && !/\/(typescript|@types\/.*)$/.test(path) && existsSync(path))
        .map((path) => {
          const name = path.split('node_modules/').at(-1)!
          const files = readdirSync(path).filter((f) => /^(licen[sc]e|copying|notice)/i.test(f))
          const text = files.map((f) => read(`${path}/${f}`)).join('\n\n') || missing[name]
          if (!text) throw new Error(`No license text found for ${name}`)
          return `${name} ${packages[path].version} (${packages[path].license})\n\n${text}`
        })
      texts.push(`Draco decoder, included in three (Apache-2.0)\n\nCopyright The Draco Authors\n\n${apache}`)
      // The byte order mark makes browsers read the file as UTF-8 on any host.
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: `\uFEFF${texts.join(`\n\n${'='.repeat(80)}\n\n`)}\n` })
    },
  }
}
