import { MENSAGEM_SEM_RESPOSTA, type ProblemDetails } from '@uniplus/shared-core/http';
import type { ItemDeConferenciaDto, MarcacaoDaConferenciaDto } from '@uniplus/shared-data/selecao';

import {
  mensagensDasRecusas,
  type TabelaDeRecusas,
} from '../../../envio-de-comando/causas-da-recusa';
import {
  comMarcacao,
  type EscolhasPorGravar,
  type GravacaoDasRespostas,
  type RespostasDaConferencia,
  type SituacaoDaGravacao,
} from './conferencia';

/** O motivo de cada item que o último envio não gravou. */
export type FalhasDaGravacao = Readonly<Record<string, string>>;

const SEM_VERSAO =
  'Não foi possível conferir qual versão do cadastro você estava vendo. Confira e grave de novo.';

const TABELA: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: {
    'avaliacao.precondicao_falhou':
      'O cadastro mudou depois que você o abriu. Confira e grave de novo.',
    'avaliacao.precondicao_requerida': SEM_VERSAO,
    precondicao_malformada: SEM_VERSAO,
    'conferencia_da_banca.alterada_em_outra_aba':
      'As marcações mudaram em outra aba. O que você marcou aqui foi mantido: confira e grave de novo.',
  },
};

const CAMPO_DE_MARCACAO = /^marcacoes\[(\d+)\]/;

export function respostasDosItens(itens: readonly ItemDeConferenciaDto[]): RespostasDaConferencia {
  return Object.fromEntries(
    itens.flatMap((item) => (item.resposta ? [[item.chave, item.resposta]] : [])),
  );
}

export function comAsEscolhas(
  gravadas: RespostasDaConferencia,
  escolhas: EscolhasPorGravar,
): RespostasDaConferencia {
  return Object.entries(escolhas).reduce(
    (respostas, [chave, resposta]) => comMarcacao(respostas, { chave, resposta }),
    gravadas,
  );
}

/** A escolha igual ao gravado já não é mudança, salvo enquanto há um envio do item em curso. */
export function soOQueDifere(
  escolhas: EscolhasPorGravar,
  gravadas: RespostasDaConferencia,
  emEnvio: readonly string[],
): EscolhasPorGravar {
  const mudancas = Object.entries(escolhas).filter(
    ([chave, resposta]) => emEnvio.includes(chave) || resposta !== (gravadas[chave] ?? null),
  );
  return Object.fromEntries(mudancas);
}

export function somenteAsChaves<T>(
  campos: Readonly<Record<string, T>>,
  chaves: ReadonlySet<string>,
): Readonly<Record<string, T>> {
  return Object.fromEntries(Object.entries(campos).filter(([chave]) => chaves.has(chave)));
}

/** O item que falhou só volta a ser enviado quando a pessoa o marca ou pede para gravar. */
export function marcacoesAEnviar(
  escolhas: EscolhasPorGravar,
  falhas: FalhasDaGravacao,
): readonly MarcacaoDaConferenciaDto[] {
  return Object.entries(escolhas)
    .filter(([chave]) => falhas[chave] === undefined)
    .map(([chave, resposta]) => ({ chave, resposta }));
}

export function estadosDaGravacao(
  escolhas: EscolhasPorGravar,
  emEnvio: readonly string[],
  falhas: FalhasDaGravacao,
): GravacaoDasRespostas {
  const estado = (chave: string): SituacaoDaGravacao => {
    if (emEnvio.includes(chave)) return { situacao: 'gravando' };
    const motivo = falhas[chave];
    return motivo ? { situacao: 'falha', motivo } : { situacao: 'por-gravar' };
  };
  return Object.fromEntries(Object.keys(escolhas).map((chave) => [chave, estado(chave)]));
}

/**
 * O motivo de cada item não gravado. Quando a API aponta os itens de todas as causas, só eles
 * falham e os demais são enviados de novo; senão o envio inteiro falha.
 */
export function motivosDaRecusa(
  problema: ProblemDetails | null,
  enviadas: readonly MarcacaoDaConferenciaDto[],
): FalhasDaGravacao {
  const porItem = problema ? motivosPorItem(problema, enviadas) : null;
  if (porItem) return porItem;
  const motivo = problema ? mensagensDasRecusas(problema, TABELA).join(' ') : MENSAGEM_SEM_RESPOSTA;
  return Object.fromEntries(enviadas.map(({ chave }) => [chave, motivo]));
}

function motivosPorItem(
  problema: ProblemDetails,
  enviadas: readonly MarcacaoDaConferenciaDto[],
): FalhasDaGravacao | null {
  const causas = problema.errors ?? [];
  const motivos: Record<string, string> = {};
  for (const causa of causas) {
    const chave = chaveDaCausa(causa, enviadas);
    if (!chave) return null;
    const [mensagem] = mensagensDasRecusas({ ...problema, errors: [causa] }, TABELA);
    motivos[chave] = motivos[chave] ? `${motivos[chave]} ${mensagem}` : mensagem;
  }
  return causas.length > 0 ? motivos : null;
}

export function chaveDaCausa(
  causa: NonNullable<ProblemDetails['errors']>[number],
  enviadas: readonly MarcacaoDaConferenciaDto[],
): string | undefined {
  const apontada = causa.identificadores?.find((item) => item.lista === 'marcacoes');
  const posicao = CAMPO_DE_MARCACAO.exec(causa.field ?? '')?.[1];
  return apontada?.identificador ?? enviadas[Number(posicao)]?.chave;
}
