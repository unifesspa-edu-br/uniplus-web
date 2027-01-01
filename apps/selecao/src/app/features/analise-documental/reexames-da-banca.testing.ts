import type { HttpTestingController } from '@angular/common/http/testing';
import { SituacaoDoReexameCodigo, type ReexameNaListaDto } from '@uniplus/shared-data/selecao';

import {
  abrir,
  assentar,
  cadastro,
  pedidoDaLista,
  pedidoDoResumo,
  pedidoDosReexames,
  resumo,
  type Fixture,
} from './analise-documental.testing';

export const COM_TOTAL = (total: number) => ({ headers: { 'X-Total-Count': String(total) } });

export const ACESSO_ENCERRADO = {
  title: 'Acesso encerrado',
  detail: 'Seu acesso a esta banca terminou.',
};

export function reexame(parcial: Partial<ReexameNaListaDto> = {}): ReexameNaListaDto {
  return {
    recursoId: 'r1',
    numeroInscricao: '2027000001',
    nome: 'Leandro Teste',
    chamada: { id: 'c1', numero: 1 },
    situacao: { codigo: SituacaoDoReexameCodigo.PENDENTE, rotulo: 'Pendente' },
    prazoEncerradoEm: '2027-02-03T14:35:00Z',
    documentos: 2,
    concluidoEm: null,
    ...parcial,
  };
}

/** Abre a tela e responde a lista dos cadastros e o resumo; o pedido dos reexames fica à espera. */
export async function abrirSemResponderReexames(http: HttpTestingController): Promise<Fixture> {
  const fixture = await abrir();
  pedidoDaLista(http).flush([cadastro()]);
  pedidoDoResumo(http).flush(resumo());
  await assentar(fixture);
  return fixture;
}

export async function abrirComReexames(
  http: HttpTestingController,
  lista: readonly ReexameNaListaDto[],
  cabecalhos?: Record<string, string>,
): Promise<Fixture> {
  const fixture = await abrirSemResponderReexames(http);
  const resposta = cabecalhos ? { headers: cabecalhos } : undefined;
  pedidoDosReexames(http).flush([...lista], resposta);
  await assentar(fixture);
  return fixture;
}
