import {
  decodeBase64,
  encodeBase64,
}                             from './base64'

const encoder                 = new TextEncoder()
const decoder                 = new TextDecoder()
const prefix                  = encoder.encode('Salted__')
const SALT_LENGTH             = 8
const HEADER_LENGTH           = prefix.length + SALT_LENGTH
const KEY_LENGTH              = 32
const IV_LENGTH               = 16
const ITERATIONS              = 10000

/** The publicly known CIP-83 default. Callers must explicitly select a passphrase. */
export const DEFAULT_MSG_PASSWORD = 'cardano'

// The basic format derives the AES key and IV from one PBKDF2 output.
const derive                  = async (salt: Uint8Array<ArrayBuffer>, password: string, usage: 'encrypt' | 'decrypt') => {

  const subtle                = globalThis.crypto.subtle
  const secret                = await subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [ 'deriveBits' ])
  const bytes                 = await subtle.deriveBits({
    name:                     'PBKDF2',
    hash:                     'SHA-256',
    salt,
    iterations:               ITERATIONS
  }, secret, (KEY_LENGTH + IV_LENGTH) * 8)

  const key                   = await subtle.importKey('raw', bytes.slice(0, KEY_LENGTH), 'AES-CBC', false, [ usage ])
  const algorithm             = { name: 'AES-CBC', iv: bytes.slice(KEY_LENGTH) }

  return { key, algorithm }
}

const errorMessage            = (error: unknown) => error instanceof Error ? error.message : String(error)

/** Encode a JSON value, preserving legacy string and object payloads. */
export const encryptMessage   = async (msg: unknown, password: string, enc: string = 'basic'): Promise<string> => {

  if (enc !== 'basic')        { throw new Error('Unsupported decryption type: ' + enc) }

  try {

    const salt                = globalThis.crypto.getRandomValues(new Uint8Array(SALT_LENGTH))
    const { key, algorithm }  = await derive(salt, password, 'encrypt')
    const plaintext           = encoder.encode(JSON.stringify(msg))
    const ciphertext          = await globalThis.crypto.subtle.encrypt(algorithm, key, plaintext)
    const envelope            = new Uint8Array(HEADER_LENGTH + ciphertext.byteLength)

    envelope.set(prefix)
    envelope.set(salt, prefix.length)
    envelope.set(new Uint8Array(ciphertext), HEADER_LENGTH)

    return encodeBase64(envelope)
  }

  catch (error) {

    throw new Error('Failed to encrypt message: ' + errorMessage(error))
  }
}

type JsonValue                = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

/** Legacy JSON decoder. Strings become lines, arrays and objects retain their shape. */
export const decryptMessage   = async (msg: string, password: string, enc: string = 'basic'): Promise<Exclude<JsonValue, string>> => {

  if (enc !== 'basic')        { throw new Error('Unsupported decryption type: ' + enc) }

  try {

    const envelope            = decodeBase64(msg)
    const salt                = envelope.subarray(prefix.length, HEADER_LENGTH)
    const { key, algorithm }  = await derive(salt, password, 'decrypt')
    const plaintext           = await globalThis.crypto.subtle.decrypt(algorithm, key, envelope.subarray(HEADER_LENGTH))
    const payload: JsonValue  = JSON.parse(decoder.decode(plaintext))

    return typeof payload === 'string' ? payload.split('\n') : payload
  }

  catch (error) {

    throw new Error('Failed to decrypt message: ' + errorMessage(error))
  }
}
