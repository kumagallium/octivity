/**
 * localStorage / sessionStorage への唯一の入口。
 *
 * ブラウザによっては、メソッドを呼ぶ前の `localStorage` という**参照そのもの**が
 * SecurityError を投げる（Safari の「すべての Cookie をブロック」、
 * サイトデータのブロック、allow-same-origin の無い iframe）。
 * そのため `safeGet(localStorage)` のように引数として渡す書き方では、
 * 関数の中に try/catch を置いても捕まえられない。
 *
 * ここを通せば、保存領域は「使えるか使えないか」だけの存在になり、
 * 使えない環境でもアプリは普通に動く（キャッシュも設定の記憶も効かないだけ）。
 */

type Kind = 'local' | 'session';

function store(kind: Kind): Storage | null {
  try {
    const s = kind === 'local' ? window.localStorage : window.sessionStorage;
    // 参照できても使えないことがあるので、往復させて確かめる
    const probe = '__octivity_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

/** 使用可否は環境ごとに決まるので、一度だけ判定して使い回す */
const local = store('local');
const session = store('session');

export function localAvailable(): boolean {
  return local !== null;
}

export function readLocal(key: string): string | null {
  try {
    return local?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: string): boolean {
  try {
    local?.setItem(key, value);
    return local !== null;
  } catch {
    return false;
  }
}

export function removeLocal(key: string): void {
  try {
    local?.removeItem(key);
  } catch {
    /* noop */
  }
}

/** PREFIX に前方一致するキーを列挙する。触れない環境では空を返す */
export function localKeys(prefix: string): string[] {
  const out: string[] = [];
  try {
    if (local === null) return out;
    for (let i = 0; i < local.length; i++) {
      const key = local.key(i);
      if (key !== null && key.startsWith(prefix)) out.push(key);
    }
  } catch {
    return [];
  }
  return out;
}

export function readSession(key: string): string | null {
  try {
    return session?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeSession(key: string, value: string): boolean {
  try {
    session?.setItem(key, value);
    return session !== null;
  } catch {
    return false;
  }
}

export function removeSession(key: string): void {
  try {
    session?.removeItem(key);
  } catch {
    /* noop */
  }
}
