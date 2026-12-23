import { describe, expect, it } from 'vitest';

import { ABERTO, ENCERRADO } from './convocacao.testing';
import { impedimentoDoEnvio } from './impedimento-do-envio';

const EM_ANALISE = { codigo: 'uniplus.selecao.um', mensagem: 'O seu cadastro está em análise.' };
const OUTRO = { codigo: 'uniplus.selecao.dois', mensagem: 'Falta verificar o vínculo.' };

describe('impedimentoDoEnvio', () => {
  it.each([
    ['a API não publica o campo', ABERTO],
    ['nada impede', { ...ABERTO, aceitaEnvio: true, impedimentosDoEnvio: [] }],
    ['o prazo terminou', { ...ENCERRADO, impedimentosDoEnvio: [EM_ANALISE] }],
  ])('é nulo quando %s', (_, resumo) => {
    expect(impedimentoDoEnvio(resumo)).toBeNull();
  });

  it('junta as mensagens de todos os impedimentos', () => {
    const resumo = { ...ABERTO, impedimentosDoEnvio: [EM_ANALISE, OUTRO] };

    expect(impedimentoDoEnvio(resumo)).toBe(`${EM_ANALISE.mensagem} ${OUTRO.mensagem}`);
  });
});
