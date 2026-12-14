import {
  decryptMessage,
  encryptMessage,
}                             from './message'

const messageLines            = (value: unknown): string[] => {

  // Snapshot before key derivation and expose sparse slots to validation.
  const lines                 = Array.isArray(value) ? [ ...value ] : undefined

  if (!lines || !lines.every(line => typeof line === 'string')) {

    throw new TypeError('Expected an array of message strings')
  }

  return lines
}

export const encryptMessageLines = async (lines: readonly string[], password: string): Promise<string> => {

  return encryptMessage(messageLines(lines), password)
}

export const decryptMessageLines = async (encoded: string, password: string): Promise<string[]> => {

  return messageLines(await decryptMessage(encoded, password))
}
