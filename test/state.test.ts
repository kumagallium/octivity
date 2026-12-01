import { describe, expect, it } from 'vitest';
import { DEFAULT_VIEW, decodeState, encodeState, normalizeView } from '../src/state';

describe('decodeState', () => {
  it('空のクエリなら既定値になる', () => {
    const s = decodeState('');
    expect(s.repos).toEqual([]);
    expect(s.view).toEqual(DEFAULT_VIEW);
  });

  it('リポジトリを正規化し、重複を除く', () => {
    const s = decodeState('?r=vitejs/vite,https://github.com/rollup/rollup,VITEJS/VITE');
    expect(s.repos).toEqual(['vitejs/vite', 'rollup/rollup']);
  });

  it('不正な値は既定値にフォールバックする', () => {
    const s = decodeState('?m=bogus&g=fortnight&x=spiral&n=zzz&s=7');
    expect(s.view.metric).toBe(DEFAULT_VIEW.metric);
    expect(s.view.granularity).toBe(DEFAULT_VIEW.granularity);
    expect(s.view.xMode).toBe(DEFAULT_VIEW.xMode);
    expect(s.view.normalize).toBe(DEFAULT_VIEW.normalize);
    expect(s.view.smooth).toBe(DEFAULT_VIEW.smooth);
  });

  it('系列の単位と人数を読む', () => {
    const s = decodeState('?b=account&t=20');
    expect(s.view.seriesBy).toBe('account');
    expect(s.view.topAccounts).toBe(20);
  });

  it('表示形式を読む', () => {
    expect(decodeState('?a=stacked').view.chartStyle).toBe('stacked');
    expect(decodeState('?a=bogus').view.chartStyle).toBe(DEFAULT_VIEW.chartStyle);
  });

  it('ボットは既定で除外し、bots=1 のときだけ含める', () => {
    expect(decodeState('').view.excludeBots).toBe(true);
    expect(decodeState('?bots=1').view.excludeBots).toBe(false);
  });

  it('未知の系列単位・人数は既定値に戻す', () => {
    const s = decodeState('?b=galaxy&t=7');
    expect(s.view.seriesBy).toBe(DEFAULT_VIEW.seriesBy);
    expect(s.view.topAccounts).toBe(DEFAULT_VIEW.topAccounts);
  });

  it('フラグを読む', () => {
    const s = decodeState('?c=1&l=1&s=12&x=age');
    expect(s.view.cumulative).toBe(true);
    expect(s.view.logScale).toBe(true);
    expect(s.view.smooth).toBe(12);
    expect(s.view.xMode).toBe('age');
  });
});

describe('encodeState', () => {
  it('既定値は書き出さない', () => {
    expect(encodeState({ repos: [], view: { ...DEFAULT_VIEW } })).toBe('');
    expect(encodeState({ repos: ['a/b'], view: { ...DEFAULT_VIEW } })).toBe('?r=a%2Fb');
  });

  it('往復しても状態が変わらない', () => {
    const original = {
      repos: ['vitejs/vite', 'rollup/rollup'],
      view: {
        // 矛盾しない組み合わせにすること。normalizeView が補正すると往復しない
        metric: 'churn' as const,
        granularity: 'quarter' as const,
        xMode: 'age' as const,
        seriesBy: 'repository' as const,
        topAccounts: 20,
        excludeBots: false,
        cumulative: true,
        smooth: 6,
        normalize: 'peak' as const,
        logScale: true,
        chartStyle: 'line' as const,
      },
    };
    expect(decodeState(encodeState(original))).toEqual(original);
  });

  it('トークンらしきものを URL に載せない', () => {
    const url = encodeState({ repos: ['a/b'], view: { ...DEFAULT_VIEW } });
    expect(url).not.toMatch(/token|ghp_|github_pat/i);
  });
});

describe('normalizeView', () => {
  const base = { ...DEFAULT_VIEW };

  it('アカウント別では年齢軸を実日付に戻す', () => {
    const out = normalizeView({ ...base, seriesBy: 'account', xMode: 'age' });
    expect(out.xMode).toBe('date');
  });

  it('アカウント別では貢献者数をコミット数に置き換える', () => {
    // 1系列=1人なので、貢献者数は常に 0 か 1 になり読む意味がない
    const out = normalizeView({ ...base, seriesBy: 'account', metric: 'contributors' });
    expect(out.metric).toBe('commits');
  });

  it('積み上げではピーク正規化を外す', () => {
    const out = normalizeView({ ...base, chartStyle: 'stacked', normalize: 'peak' });
    expect(out.normalize).toBe('none');
  });

  it('積み上げとシェアは 100% 積み上げとして残す', () => {
    const out = normalizeView({ ...base, chartStyle: 'stacked', normalize: 'share' });
    expect(out.normalize).toBe('share');
  });

  it('リポジトリ別なら年齢軸も貢献者数もそのまま通す', () => {
    const out = normalizeView({ ...base, xMode: 'age', metric: 'contributors' });
    expect(out.xMode).toBe('age');
    expect(out.metric).toBe('contributors');
  });

  it('冪等である', () => {
    const once = normalizeView({ ...base, seriesBy: 'account', xMode: 'age', metric: 'contributors' });
    expect(normalizeView(once)).toEqual(once);
  });
});

describe('decodeState が矛盾した URL を補正する', () => {
  it('?b=account&x=age&m=contributors を正す', () => {
    const s = decodeState('?b=account&x=age&m=contributors');
    expect(s.view.xMode).toBe('date');
    expect(s.view.metric).toBe('commits');
  });

  it('?a=stacked&n=peak を正す', () => {
    expect(decodeState('?a=stacked&n=peak').view.normalize).toBe('none');
  });
});
