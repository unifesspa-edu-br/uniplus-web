import type { IdentificacaoDoRecurso, RecursoDaInscricaoDto } from '@uniplus/shared-data/selecao';

import { type Caminho, caminhoDaVersao, caminhoDoRecurso } from './caminhos-do-recurso';
import { fimDoPrazoPorExtenso } from './prazo-do-recurso';
import { dataDoEnvioPorExtenso } from './situacao-do-recurso';

export interface AcaoDoPrazo {
  readonly texto: string;
  readonly caminho: Caminho;
  readonly principal: boolean;
}

/** Um prazo de recurso como a lista o mostra. */
export interface PrazoNaLista {
  readonly id: string;
  readonly resultado: string;
  readonly publicadoEm: string;
  readonly fimDoPrazo: string;
  readonly decisoes: readonly string[];
  readonly enviado: string;
  readonly impedimento: string | null;
  readonly acoes: readonly AcaoDoPrazo[];
}

export function prazoNaLista(processoId: string, recurso: RecursoDaInscricaoDto): PrazoNaLista {
  const { prazoDeRecursoId, resultado } = recurso;
  return {
    id: prazoDeRecursoId,
    resultado: resultado.tipoNome,
    publicadoEm: dataDoEnvioPorExtenso(resultado.publicadoEm),
    fimDoPrazo: fimDoPrazoPorExtenso(recurso.prazo.encerraEm),
    decisoes: nomesDasDecisoes(recurso),
    enviado: oQueFoiEnviado(recurso),
    impedimento: recurso.impedimento?.mensagem ?? null,
    acoes: acoesDoPrazo({ processoSeletivoId: processoId, prazoDeRecursoId }, recurso),
  };
}

function nomesDasDecisoes({ decisoesContestaveis }: RecursoDaInscricaoDto): readonly string[] {
  return decisoesContestaveis.map((d) => `${d.descricao} (${d.lugar})`);
}

function oQueFoiEnviado({ recurso }: RecursoDaInscricaoDto): string {
  return recurso
    ? `Versão ${recurso.versaoAtual}, enviada em ${dataDoEnvioPorExtenso(recurso.ultimaVersaoEm)}`
    : 'Você ainda não enviou recurso';
}

/** O que a API permite no prazo. Sem recurso e sem permissão de apresentar, não há o que abrir. */
function acoesDoPrazo(
  identificacao: IdentificacaoDoRecurso,
  { recurso, podeApresentar, podeAlterar }: RecursoDaInscricaoDto,
): readonly AcaoDoPrazo[] {
  const caminho = caminhoDoRecurso(identificacao);
  if (podeApresentar) return [{ texto: 'Apresentar recurso', caminho, principal: true }];
  if (recurso === null) return [];
  if (!podeAlterar) return [{ texto: 'Ver recurso', caminho, principal: true }];
  const comprovante = caminhoDaVersao(identificacao, recurso.versaoAtual);
  return [
    { texto: 'Alterar recurso', caminho, principal: true },
    { texto: 'Ver comprovante', caminho: comprovante, principal: false },
  ];
}
