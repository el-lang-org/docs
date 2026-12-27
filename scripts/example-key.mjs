/**
 * The name under which an example's paths are stored. It depends only on the
 * code, so an edited example stops matching instead of showing old paths.
 */
export function exampleKey(code) {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (const char of code.trimEnd()) {
    const unit = char.codePointAt(0)
    a = Math.imul(a ^ unit, 2654435761)
    b = Math.imul(b ^ unit, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
