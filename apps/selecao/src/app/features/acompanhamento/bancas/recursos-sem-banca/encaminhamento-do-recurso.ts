import { Injectable, computed, inject } from '@angular/core';
import { EnvioComDesfecho, STATUS_HTTP, type ProblemDetails } from '@uniplus/shared-core/http';
import { RecursosSemBancaApi, type LocalDosRecursosSemBanca } from '@uniplus/shared-data/selecao';
import { recusaVista, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

export interface RecursoAEncaminhar {
  readonly local: LocalDosRecursosSemBanca;
  readonly recursoId: string;
  readonly descricao: string;
}

const JA_ENCAMINHADO = 'uniplus.selecao.recurso.ja_encaminhado';
const SEM_BANCA_APTA = 'uniplus.selecao.recurso.sem_banca_apta';
const RECUSAS_QUE_PEDEM_RELEITURA = [
  JA_ENCAMINHADO,
  SEM_BANCA_APTA,
  'uniplus.selecao.recurso.banca_nao_apta',
  'uniplus.selecao.recurso.destino_nao_definido',
  'uniplus.selecao.recurso.analise_manual',
  'uniplus.selecao.recurso.analise_automatica',
  'uniplus.selecao.recurso.banca_encerrada',
];

const TABELA_DE_RECUSAS: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.recurso.'],
  textos: {},
};

/** A linha pode ter saído da lista: a releitura é registrada, e só se faz nesses casos. */
export function aLinhaPodeTerMudado({ status, code, errors }: ProblemDetails): boolean {
  const codigos = [code, ...(errors ?? []).map((erro) => erro.code)];
  return (
    status === STATUS_HTTP.NAO_ENCONTRADO ||
    codigos.some((codigo) => RECUSAS_QUE_PEDEM_RELEITURA.includes(codigo ?? ''))
  );
}

/** O que a recusa não diz: sem banca apta, o recurso não se perde. */
export function complementoDaRecusa(problema: ProblemDetails | null | undefined): string {
  const codigos = [problema?.code, ...(problema?.errors ?? []).map((erro) => erro.code)];
  return [
    codigos.includes(JA_ENCAMINHADO) && 'Outra operação já encaminhou este recurso.',
    codigos.includes(SEM_BANCA_APTA) && 'O recurso continua recebido.',
  ]
    .filter(Boolean)
    .join(' ');
}

/** O ato de «Encaminhar» e o que dizer das recusas dele. */
@Injectable()
export class EncaminhamentoDoRecurso {
  private readonly api = inject(RecursosSemBancaApi);
  readonly envio = new EnvioComDesfecho<RecursoAEncaminhar, void>({
    chamar: ({ local, recursoId }, contexto) =>
      this.api.encaminhar(local.processoId, recursoId, contexto),
    identificar: ({ descricao }) => descricao,
    conteudoDaChave: ({ local, recursoId }) => ({ ...local, recursoId }),
  });
  readonly recusa = computed(() => recusaVista(this.envio.recusa(), {}, TABELA_DE_RECUSAS));
}
