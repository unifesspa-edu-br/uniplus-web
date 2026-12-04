import { acaoDoAtalho } from './atalhos-do-editor';

describe('atalhos do editor', () => {
  it.each([
    ['b', 'negrito'],
    ['i', 'italico'],
    ['k', 'link'],
    ['z', 'desfazer'],
    ['y', 'refazer'],
  ])('reconhece %s com Ctrl e Cmd', (key, acao) => {
    expect(acaoDoAtalho(new KeyboardEvent('keydown', { key, ctrlKey: true }))).toBe(acao);
    expect(acaoDoAtalho(new KeyboardEvent('keydown', { key, metaKey: true }))).toBe(acao);
  });
  it.each([{ ctrlKey: true }, { metaKey: true }])('refaz com Shift+Z', (modificador) => {
    expect(
      acaoDoAtalho(new KeyboardEvent('keydown', { key: 'z', shiftKey: true, ...modificador })),
    ).toBe('refazer');
  });
  it.each([{ ctrlKey: true }, { metaKey: true }])('não associa Enter a uma ação', (modificador) => {
    expect(
      acaoDoAtalho(new KeyboardEvent('keydown', { key: 'Enter', ...modificador })),
    ).toBeUndefined();
  });
});
