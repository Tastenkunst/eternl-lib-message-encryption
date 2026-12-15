import {
  createCipheriv,
  createDecipheriv,
  pbkdf2Sync,
}                             from 'node:crypto'

import {
  describe,
  expect,
  it,
  vi,
}                             from 'vitest'

import {
  DEFAULT_MSG_PASSWORD,
  decryptMessage,
  decryptMessageLines,
  encryptMessage,
  encryptMessageLines,
}                             from './index'

// Fixed OpenSSL-compatible example with synthetic lines and salt 0102030405060708.
const vector                  = 'U2FsdGVkX18BAgMEBQYHCAESC6X50J+lIgpVJL7WoX8j86VgNeDFbRVGuFB6Tkl+'
const lines                   = [ 'Cardano', 'Hello 💡' ]

const derive                  = (salt: Buffer, password: string) => {

  const bytes                 = pbkdf2Sync(password, salt, 10000, 48, 'sha256')

  return { key: bytes.subarray(0, 32), iv: bytes.subarray(32) }
}

const seal                    = (value: unknown, password: string): string => {

  const salt                  = Buffer.from('0102030405060708', 'hex')
  const { key, iv }           = derive(salt, password)
  const cipher                = createCipheriv('aes-256-cbc', key, iv)

  return Buffer.concat([ Buffer.from('Salted__'), salt, cipher.update(JSON.stringify(value)), cipher.final() ]).toString('base64')
}

const open                    = (encoded: string, password: string): unknown => {

  const data                  = Buffer.from(encoded, 'base64')
  const { key, iv }           = derive(data.subarray(8, 16), password)
  const decipher              = createDecipheriv('aes-256-cbc', key, iv)

  expect(data.subarray(0, 8).toString()).toBe('Salted__')

  return JSON.parse(Buffer.concat([ decipher.update(data.subarray(16)), decipher.final() ]).toString())
}

describe('CIP-83 basic messages', () => {

  it('reads independently generated encrypted lines with the published default', async () => {

    expect(DEFAULT_MSG_PASSWORD).toBe('cardano')
    expect(seal(lines, DEFAULT_MSG_PASSWORD)).toBe(vector)
    await expect(decryptMessageLines(vector, DEFAULT_MSG_PASSWORD)).resolves.toEqual(lines)
  })

  it('generates fresh salts and interoperates with the Node cipher API', async () => {

    const password            = 'test combining päss 💡'
    const first               = await encryptMessageLines(lines, password)
    const second              = await encryptMessageLines(lines, password)

    expect(first).not.toEqual(second)
    expect(open(first, password)).toEqual(lines)
    expect(open(second, password)).toEqual(lines)
  })

  it('encrypts the validated lines even if the caller edits the input while waiting', async () => {

    const input               = [ 'original' ]
    const pending             = encryptMessageLines(input, 'test')

    input[0]                  = 'changed'

    expect(open(await pending, 'test')).toEqual([ 'original' ])
    await expect(encryptMessageLines(new Array<string>(1), 'test')).rejects.toThrow('array of message strings')
  })

  it('supports browsers without a Buffer global and long base64 payloads', async () => {

    const input               = [ '', '🧪'.repeat(20000), 'end' ]

    vi.stubGlobal('Buffer', undefined)

    try {

      const decoded           = await decryptMessageLines(vector, DEFAULT_MSG_PASSWORD)
      const encoded           = await encryptMessageLines(input, 'browser')
      const roundTrip         = await decryptMessageLines(encoded, 'browser')

      expect(decoded).toEqual(lines)
      expect(roundTrip).toEqual(input)
    }

    finally {

      vi.unstubAllGlobals()
    }
  })

  it.each([ '', 'one\n\ntwo\n', 'one\r\ntwo', 'first\0last' ])('reads legacy strings as lines (%j)', async value => {

    const encoded             = await encryptMessage(value, 'legacy')

    expect(open(encoded, 'legacy')).toBe(value)
    await expect(decryptMessageLines(seal(value, 'legacy'), 'legacy')).resolves.toEqual(value.split('\n'))
  })

  it('preserves non-string JSON scalars and nested values', async () => {

    for (const payload of [ null, false, 0, [ 'one', { count: 2 }, null ] ]) {

      await expect(decryptMessage(seal(payload, 'metadata'), 'metadata')).resolves.toEqual(payload)
    }
  })

  it('retains the legacy JSON API without accepting objects as line arrays', async () => {

    const payload             = { text: 'hello world', index: 4, tags: [ 'a', 'b' ] }
    const encoded             = await encryptMessage(payload, 'metadata')

    await expect(decryptMessage(encoded, 'metadata')).resolves.toEqual(payload)
    await expect(decryptMessageLines(encoded, 'metadata')).rejects.toThrow('array of message strings')
    await expect(decryptMessageLines(seal([ 'valid', 7 ], 'metadata'), 'metadata')).rejects.toThrow('array of message strings')
    await expect(encryptMessageLines([ 7 ] as unknown as string[], 'metadata')).rejects.toThrow('array of message strings')
  })

  it('preserves errors for unsupported modes, wrong passwords and unreadable payloads', async () => {

    await expect(encryptMessage(lines, 'pw', 'advanced')).rejects.toThrow('Unsupported decryption type: advanced')
    await expect(decryptMessage(vector, 'pw', 'advanced')).rejects.toThrow('Unsupported decryption type: advanced')
    await expect(decryptMessage(vector, 'wrong')).rejects.toThrow('Failed to decrypt message:')
    await expect(decryptMessage(vector.slice(0, -8), 'pw')).rejects.toThrow('Failed to decrypt message:')
    await expect(encryptMessage(1n, 'pw')).rejects.toThrow('Failed to encrypt message:')
  })
})
