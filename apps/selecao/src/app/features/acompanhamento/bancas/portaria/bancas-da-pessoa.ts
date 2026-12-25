import type { BancaDaPessoaDto, PeriodoDeTrabalhoDto } from '@uniplus/shared-data/selecao';
import { instanteLegivel } from '@uniplus/shared-utils';

function identificacao({ nome, titularidade, funcao, situacao }: BancaDaPessoaDto): string {
  const montagem = situacao.codigo === 'EM_MONTAGEM' ? ', em montagem' : '';
  return `${nome} (${titularidade.rotulo}, ${funcao.rotulo}${montagem})`;
}

function horario({ numeroDaChamada, iniciaEm, terminaEm }: PeriodoDeTrabalhoDto): string {
  const chamada = numeroDaChamada === null ? '' : `chamada ${numeroDaChamada}, `;
  return `${chamada}de ${instanteLegivel(iniciaEm)} a ${instanteLegivel(terminaEm)}`;
}

/** As bancas da pessoa, cada uma com a titularidade e a função dela. Vazio se não está em nenhuma. */
export function descricaoDasBancas(bancas: readonly BancaDaPessoaDto[]): string {
  return bancas.map(identificacao).join('; ');
}

/** Cada banca da pessoa além da que se está montando, com os horários dela. */
export function outrasBancasDaPessoa(
  bancas: readonly BancaDaPessoaDto[],
  bancaMontada: string,
): readonly string[] {
  return bancas
    .filter(({ bancaId }) => bancaId !== bancaMontada)
    .map((banca) => {
      const horarios = banca.periodosDeTrabalho.map(horario).join('; ');
      return `${identificacao(banca)}: ${horarios || 'sem horário cadastrado'}.`;
    });
}
