import assert                 from 'node:assert/strict'
import { execFileSync }       from 'node:child_process'
import { access, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir }             from 'node:os'
import { join }               from 'node:path'

const scratch                 = await mkdtemp(join(tmpdir(), 'message-encryption-'))
const scope                   = join(scratch, 'node_modules', '@eternl')
const packed                  = join(scope, 'message-encryption')

try {

  execFileSync('pnpm', [ 'pack', '--pack-destination', scratch ])

  const archive               = (await readdir(scratch)).find(file => file.endsWith('.tgz'))

  assert.ok(archive)
  await mkdir(scope, { recursive: true })
  execFileSync('tar', [ '-xzf', join(scratch, archive), '-C', scratch ])
  await rename(join(scratch, 'package'), packed)

  const manifest              = JSON.parse(await readFile(join(packed, 'package.json'), 'utf8'))
  const source                = JSON.parse(await readFile('package.json', 'utf8'))

  const index                 = await readFile(join(packed, 'llms.txt'), 'utf8')

  for (const [, link] of index.matchAll(/\]\((\.\/[^)#]+)(?:#[^)]*)?\)/g)) {

    await access(join(packed, link))
  }

  assert.deepEqual(await readFile(join(packed, 'CHANGELOG.md')), await readFile('CHANGELOG.md'))
  assert.equal(manifest.name, '@eternl/message-encryption')
  assert.equal(manifest.version, source.version)
  assert.equal(manifest.publishConfig.access, 'public')
  assert.equal(manifest.license, 'Apache-2.0')
  assert.deepEqual(await readFile(join(packed, 'LICENSE')), await readFile('LICENSE'))
  assert.deepEqual(Object.keys(manifest.exports), [ '.' ])
  assert.deepEqual(Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies, ...manifest.optionalDependencies }), [])
  assert.deepEqual(await readFile(join(packed, 'llms.txt')), await readFile('llms.txt'))

  for (const file of await readdir(join(packed, 'dist'))) {

    assert.match(file, /^index(?:\.d)?\.[cm][jt]s(?:\.map)?$/)
  }

  const js                    = `
    import assert from 'node:assert/strict'
    import { createRequire } from 'node:module'
    import * as esm from '@eternl/message-encryption'
    const cjs = createRequire(import.meta.url)('@eternl/message-encryption')
    const names = ['DEFAULT_MSG_PASSWORD', 'decryptMessage', 'decryptMessageLines', 'encryptMessage', 'encryptMessageLines']
    for (const [writer, reader] of [[esm, cjs], [cjs, esm]]) {
      assert.deepEqual(Object.keys(writer).sort(), names)
      const input = ['first', 'second 💡']
      const data = await writer.encryptMessageLines(input, 'test')
      assert.deepEqual(await reader.decryptMessageLines(data, 'test'), input)
    }
  `
  const ts                    = `
    import { decryptMessage, encryptMessageLines, decryptMessageLines } from '@eternl/message-encryption'
    const payload = decryptMessage('encoded', 'test')
    // @ts-expect-error Legacy JSON can also be an object, scalar or mixed array.
    const unchecked: Promise<string[]> = payload
    // @ts-expect-error Nested values must be checked before accessing them.
    payload.then(value => Array.isArray(value) && value[0].toUpperCase())
    const encoded: Promise<string> = encryptMessageLines(['test'] as const, 'test')
    const decoded: Promise<string[]> = encoded.then(value => decryptMessageLines(value, 'test'))
  `

  await writeFile(join(scratch, 'consumer.mjs'), js)
  await writeFile(join(scratch, 'consumer.mts'), ts)
  await writeFile(join(scratch, 'consumer.cts'), ts)

  execFileSync(process.execPath, [ 'consumer.mjs' ], { cwd: scratch, stdio: 'inherit' })
  execFileSync('tsc', [ '--ignoreConfig', '--noEmit', '--strict', '--module', 'NodeNext', '--target', 'ES2022', 'consumer.mts', 'consumer.cts' ],
    { cwd: scratch, stdio: 'inherit' })

  console.log('Packed ESM, CommonJS and TypeScript consumers passed.')
}

finally {

  await rm(scratch, { recursive: true, force: true })
}
