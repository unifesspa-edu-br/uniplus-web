import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';

import type { ConclusaoDaConsulta } from '../../comum-das-bancas/envio-conferido';
import { textoGravado } from '../parecer/conclusao-do-parecer';

/** O que a tela tinha do cadastro quando a devolução foi enviada. */
export interface AntesDaDevolucao {
  readonly parecerId: string | null;
  readonly devolvidaEm: string | null;
}

export function antesDaDevolucao(cadastro: CadastroAbertoDto | null): AntesDaDevolucao {
  return {
    parecerId: cadastro?.parecerVigente?.parecerId ?? null,
    devolvidaEm: cadastro?.ultimaDevolucao?.devolvidaEm ?? null,
  };
}

function ehADevolucaoEnviada(
  { ultimaDevolucao }: CadastroAbertoDto,
  antes: AntesDaDevolucao,
  justificativa: string,
): boolean {
  if (!ultimaDevolucao) return false;
  const depoisDaAnterior =
    antes.devolvidaEm === null ||
    Date.parse(ultimaDevolucao.devolvidaEm) > Date.parse(antes.devolvidaEm);
  const mesmaJustificativa =
    textoGravado(ultimaDevolucao.justificativa) === textoGravado(justificativa);
  return depoisDaAnterior && mesmaJustificativa;
}

/** Sem parecer antes do envio, como na votação encerrada, vale a última devolução não ter mudado. */
function continuaComoAntes(cadastro: CadastroAbertoDto, antes: AntesDaDevolucao): boolean {
  const depois = antesDaDevolucao(cadastro);
  if (antes.parecerId !== null) return depois.parecerId === antes.parecerId;
  return depois.parecerId === null && depois.devolvidaEm === antes.devolvidaEm;
}

export function conclusaoDaDevolucao(antes: AntesDaDevolucao, justificativa: string) {
  return (cadastro: CadastroAbertoDto): ConclusaoDaConsulta => {
    if (ehADevolucaoEnviada(cadastro, antes, justificativa)) return 'registrado';
    return continuaComoAntes(cadastro, antes) ? 'nao-registrado' : 'diferente';
  };
}
