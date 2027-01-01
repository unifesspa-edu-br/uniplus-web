import { ResultadoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';
import { expect, onTestFinished, vi } from 'vitest';

import {
  CONCLUIDO,
  DOCUMENTO_AGUARDANDO_VERIFICACAO,
  DOCUMENTO_CONCLUIDO,
  EM_VERIFICACAO,
  ReexameNaTela,
  arquivoReenviado,
  reenviado,
  reexameAberto,
} from './reexame.testing';

export const NAO_DECIDE = 'O reexame não decide o recurso.';
export const ACEITO = ResultadoDoDocumentoCodigo.ACEITO;
export const NAO_ACEITO = ResultadoDoDocumentoCodigo.NAO_ACEITO;
export const RENDA = 'Comprovante de renda';
export const IDENTIDADE = 'Documento de identidade';

export function concluido(parcial = {}) {
  return reenviado({
    recusa: null,
    conclusao: { resultado: ACEITO, itensDoEdital: [], dataDeEmissao: '2027-01-10' },
    ...parcial,
    situacaoDoReexame: DOCUMENTO_CONCLUIDO,
  });
}

export function aguardando(parcial = {}) {
  return reenviado({
    recusa: null,
    arquivos: [arquivoReenviado({ situacao: EM_VERIFICACAO })],
    ...parcial,
    situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO,
  });
}

const MARLENE = {
  grupoCodigo: 'MEMBROS',
  ocorrenciaId: 'membro-1',
  rotulo: 'Integrante 1',
  nome: 'Marlene Teste',
  cpf: '52998224725',
};

export function identidade(parcial = {}) {
  return reenviado({
    itemId: 'i2',
    exigencia: { id: 'x2', nome: IDENTIDADE },
    pessoa: MARLENE,
    arquivos: [],
    recusa: null,
    ...parcial,
  });
}

export async function concluirComSucesso(
  t: ReexameNaTela,
  reexameFinal = reexameAberto({
    situacao: CONCLUIDO,
    concluidoEm: '2027-01-12T15:00:00Z',
    itens: [concluido()],
  }),
  pedido = t.pedidoDaConclusao(),
): Promise<void> {
  await t.responderConclusao(pedido);
  await t.relerCom(reexameFinal);
}

/**
 * Passa a observar o armazenamento do navegador; a função devolvida confere que nada foi gravado
 * desde então, nem mesmo o que tenha sido apagado em seguida.
 */
export function observarArmazenamento(): () => void {
  const conteudo = () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]);
  const antes = conteudo();
  const gravacao = vi.spyOn(Storage.prototype, 'setItem');
  onTestFinished(() => gravacao.mockRestore());
  return () => {
    expect(gravacao).not.toHaveBeenCalled();
    expect(conteudo()).toBe(antes);
  };
}
