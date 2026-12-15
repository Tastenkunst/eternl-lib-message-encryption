# @eternl/message-encryption

Encode and decode [CIP-83 basic transaction messages](https://cips.cardano.org/cip/CIP-0083)
with Web Crypto. The library provides ESM, CommonJS and TypeScript declarations
and has no runtime dependencies. Use a secure browser context or a Node.js
runtime with Web Crypto. Browsers can use native base64 functions without a
Buffer polyfill.

## Message lines

```ts
import { decryptMessageLines, encryptMessageLines } from '@eternl/message-encryption'

async function roundTrip(passphrase: string) {
  const encoded = await encryptMessageLines(['Order received', 'Thank you'], passphrase)
  return decryptMessageLines(encoded, passphrase)
}
```

Pass a password explicitly. The exported `DEFAULT_MSG_PASSWORD` is the publicly
known string `cardano`. Anyone can read messages encrypted with it. Basic mode
uses AES-256-CBC without message authentication. Treat decoded content as
untrusted and validate it before use. Keep wallet secrets out of this format.

`encryptMessageLines` accepts a readonly array of strings and returns a single
base64 string. Split it into chunks of up to 64 characters when building the
transaction's `msg` field. Set `enc` to `basic`. Join the chunks in order
before calling `decryptMessageLines`. It returns an array of strings and also
reads older single-string payloads by splitting them on newlines.

## Legacy JSON

`encryptMessage(value, password)` and `decryptMessage(encoded, password)`
support JSON payloads. Arrays and objects retain their shape. Decoded strings
become arrays of lines. The optional third parameter accepts only `basic`.
Check the result before reading fields. A decrypted array can contain mixed
JSON values. Use `decryptMessageLines` when you need an array of strings.

## Development

Use Node.js 24 and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm typecheck
pnpm test
pnpm llms:check
pnpm test:package
```

The tests use synthetic messages, including a fixed salt for an independent
compatibility check. The packed consumer checks both module formats and the
TypeScript declarations. Run `pnpm test:packed` to rebuild first.

## License

[Apache-2.0](LICENSE)
