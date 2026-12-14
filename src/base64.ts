// Retain Buffer's decoding behavior where available. Browsers need no polyfill.
export const encodeBase64     = (bytes: Uint8Array): string => {

  if (typeof Buffer !== 'undefined') { return Buffer.from(bytes).toString('base64') }

  let binary                  = ''

  for (const byte of bytes) {

    binary                   += String.fromCharCode(byte)
  }

  return btoa(binary)
}

export const decodeBase64     = (encoded: string): Uint8Array<ArrayBuffer> => {

  if (typeof Buffer !== 'undefined') { return Uint8Array.from(Buffer.from(encoded, 'base64')) }

  return Uint8Array.from(atob(encoded), character => character.charCodeAt(0))
}
