import { complementoDaRecusa } from './textos-do-cadastro';

describe('complemento da recusa', () => {
  it.each(['desatualizado', 'desatualizada'])(
    'orienta a abrir novamente quando o código termina em %s',
    (final: string) => {
      const recusa = {
        campos: {},
        gerais: [{ codigo: `uniplus.selecao.${final}`, mensagem: '', pagina: null }],
        incerta: false,
      };
      expect(complementoDaRecusa(recusa, 'Outro aviso')).toBe(
        'Feche a janela e abra de novo para partir do cadastro atual. O que você digitou aqui não será mantido.',
      );
    },
  );

  it('mantém o aviso para outras recusas', () => {
    expect(complementoDaRecusa({ campos: {}, gerais: [], incerta: false }, 'Outro aviso')).toBe(
      'Outro aviso',
    );
  });
});
