/**
 * アクセストークンの保管。
 * 既定は sessionStorage（タブを閉じれば消える）で、
 * 明示的に「このブラウザに保存する」を選んだときだけ localStorage に置く。
 * どちらの場合も URL には決して載せない。
 */
import { readLocal, readSession, removeLocal, removeSession, writeLocal, writeSession } from './storage';

const KEY = 'octivity:token';

export function loadToken(): string | undefined {
  const value = readSession(KEY) ?? readLocal(KEY);
  return value !== null && value !== '' ? value : undefined;
}

export function isRemembered(): boolean {
  return readLocal(KEY) !== null;
}

/**
 * 保存できたかを返す。
 * 保存領域が使えない環境では false になり、トークンはこのタブのメモリにだけ残る。
 * 黙って消えると利用者が気付けないので、呼び出し側で伝える。
 */
export function saveToken(token: string, remember: boolean): boolean {
  clearToken();
  const trimmed = token.trim();
  if (trimmed === '') return true;
  return remember ? writeLocal(KEY, trimmed) : writeSession(KEY, trimmed);
}

export function clearToken(): void {
  removeSession(KEY);
  removeLocal(KEY);
}

/**
 * HTTP ヘッダーに載せられる文字だけでできているか。
 * 全角文字や改行が混ざったまま送ると fetch が TypeError を投げ、
 * 「ネットワークに到達できませんでした」という的外れな表示になる。
 */
export function isSendableToken(token: string): boolean {
  return /^[\x21-\x7e]+$/.test(token.trim());
}
