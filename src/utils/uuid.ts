export class SecureRandomUnavailableError extends Error {
  constructor() {
    super('Secure random source is unavailable');
    this.name = 'SecureRandomUnavailableError';
  }
}

/**
 * 生成 UUID v4。局域网 HTTP 等非安全上下文没有 crypto.randomUUID，
 * 退回 getRandomValues；两种安全随机能力都不可用时明确抛错，禁止降级为弱随机。
 */
export function createUuidV4(): string {
  const source =
    typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (source && typeof source.randomUUID === 'function') {
    try {
      return source.randomUUID();
    } catch {
      // 某些内核在非安全上下文仍暴露方法但调用失败，继续尝试 getRandomValues。
    }
  }
  if (source && typeof source.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    source.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (value) =>
      value.toString(16).padStart(2, '0'),
    ).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new SecureRandomUnavailableError();
}
