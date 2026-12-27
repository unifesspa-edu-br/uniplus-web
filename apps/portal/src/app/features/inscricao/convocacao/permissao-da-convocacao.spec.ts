import { describe, expect, it } from 'vitest';

import { ABERTO, ENCERRADO } from './convocacao.testing';
import { restricaoDaConvocacao } from './permissao-da-convocacao';

const EM_ANALISE = { codigo: 'uniplus.selecao.um', mensagem: 'O seu cadastro está em análise.' };

describe('restricaoDaConvocacao', () => {
  it.each([
    ['a API não informa o aceite', ABERTO],
    ['o envio é aceito', { ...ABERTO, aceitaEnvio: true }],
  ])('é nula quando %s', (_, resumo) => {
    expect(restricaoDaConvocacao(resumo)).toBeNull();
  });

  it('com o envio não aceito, nada se muda e informa o motivo', () => {
    const resumo = { ...ABERTO, aceitaEnvio: false, impedimentosDoEnvio: [EM_ANALISE] };

    expect(restricaoDaConvocacao(resumo)).toEqual({
      caso: 'envio-nao-aceito',
      itens: [],
      motivo: EM_ANALISE.mensagem,
    });
  });

  it('fora do prazo, o motivo é a situação do envio', () => {
    const resumo = { ...ENCERRADO, aceitaEnvio: false, impedimentosDoEnvio: [EM_ANALISE] };

    expect(restricaoDaConvocacao(resumo)?.motivo).toContain(
      'Não é mais possível preencher nem enviar este formulário.',
    );
  });
});
