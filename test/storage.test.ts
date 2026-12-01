import { describe, expect, it, vi } from 'vitest';

/**
 * 保存領域が使えない環境を2通り再現する。
 * どちらも実在し、守り方が違う。
 *  - メソッドを呼ぶと投げる（容量超過、一部のプライベートモード）
 *  - 参照そのものが投げる（Safari の「すべての Cookie をブロック」、
 *    allow-same-origin の無い iframe）
 * 後者は `f(localStorage)` のように引数へ渡す書き方だと、
 * 関数の中の try/catch では捕まえられない。
 */
function blockByMethod(): void {
  const throwing = {
    get length(): number {
      throw new DOMException('insecure', 'SecurityError');
    },
    getItem() {
      throw new DOMException('insecure', 'SecurityError');
    },
    setItem() {
      throw new DOMException('insecure', 'SecurityError');
    },
    removeItem() {
      throw new DOMException('insecure', 'SecurityError');
    },
    key() {
      throw new DOMException('insecure', 'SecurityError');
    },
    clear() {
      throw new DOMException('insecure', 'SecurityError');
    },
  };
  for (const name of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(globalThis, name, { value: throwing, configurable: true });
  }
}

function blockByReference(): void {
  for (const name of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      get(): never {
        throw new DOMException('insecure', 'SecurityError');
      },
    });
  }
}

/** storage.ts は読み込み時に一度だけ可否を判定するので、毎回読み直す */
async function freshModules() {
  vi.resetModules();
  return {
    cache: await import('../src/cache'),
    token: await import('../src/token'),
  };
}

for (const [name, block] of [
  ['メソッドが投げる環境', blockByMethod],
  ['参照そのものが投げる環境', blockByReference],
] as const) {
  describe(name, () => {
    it('キャッシュの全関数が例外を外に出さない', async () => {
      block();
      const { cache } = await freshModules();
      expect(() => cache.cacheGet('k')).not.toThrow();
      expect(() => cache.cacheSet('k', { a: 1 })).not.toThrow();
      expect(() => cache.cachePurgeOld()).not.toThrow();
      expect(() => cache.cacheClear()).not.toThrow();
      expect(() => cache.cacheSize()).not.toThrow();
    });

    it('トークンの読み書きが例外を外に出さない', async () => {
      block();
      const { token } = await freshModules();
      expect(() => token.loadToken()).not.toThrow();
      expect(() => token.isRemembered()).not.toThrow();
      expect(() => token.saveToken('abc', true)).not.toThrow();
      expect(() => token.clearToken()).not.toThrow();
    });

    it('保存できなかったことを saveToken が false で返す', async () => {
      block();
      const { token } = await freshModules();
      expect(token.saveToken('abc', true)).toBe(false);
      expect(token.saveToken('abc', false)).toBe(false);
    });

    it('読み出しは常に null になり、値を取り違えない', async () => {
      block();
      const { cache, token } = await freshModules();
      expect(cache.cacheGet('k')).toBeNull();
      expect(token.loadToken()).toBeUndefined();
    });
  });
}

describe('isSendableToken', () => {
  it('ヘッダーに載せられない文字を弾く', async () => {
    const { isSendableToken } = await import('../src/token');
    for (const bad of ['abc def', 'abc\ndef', 'ｇｉｔｈｕｂ', 'tok\u0000en', '']) {
      expect(isSendableToken(bad), JSON.stringify(bad)).toBe(false);
    }
  });

  it('通常のトークンは通す', async () => {
    const { isSendableToken } = await import('../src/token');
    expect(isSendableToken('github_pat_11ABCDEF_xyz-123')).toBe(true);
    expect(isSendableToken('  ghp_abcDEF123  ')).toBe(true);
  });
});
