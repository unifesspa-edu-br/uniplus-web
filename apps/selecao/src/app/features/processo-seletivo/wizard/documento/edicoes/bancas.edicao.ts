import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracaoPropriedadesDoRecurso,
  DocumentoDaConfiguracaoRecursoDaEtapa,
} from '@uniplus/shared-data/selecao';
import { novaChave } from '../../shared/chaves/chave-local';
import { chavesDoDocumento, chavesTomadas, type ReservasDeChaves } from '../chaves-tomadas';
import { naFase } from './fases-do-cronograma.edicao';
import { naEtapa } from './na-etapa';
import { comLista } from './secao-do-documento';
import { naRegraDeRecursoDaFase, noRecursoDaEtapa } from './recurso-por-lugar';

type Banca = DocumentoDaConfiguracaoBanca;
type Lugar = { readonly tipo: 'fase' | 'etapa'; readonly chave: string };
type Alteracao = (banca: Banca) => Banca;

function naLista(
  documento: DocumentoDaConfiguracao,
  lugar: Lugar,
  alterar: (bancas: readonly Banca[]) => readonly Banca[],
): DocumentoDaConfiguracao {
  if (lugar.tipo === 'fase')
    return naFase(documento, lugar.chave, (fase) =>
      comLista(fase, 'bancasRequeridas', alterar(fase.bancasRequeridas ?? [])),
    );
  return naEtapa(documento, lugar.chave, (etapa) =>
    comLista(etapa, 'bancas', alterar(etapa.bancas ?? [])),
  );
}

function chaveNova(documento: DocumentoDaConfiguracao, reservas: ReservasDeChaves): string {
  const tomadas = chavesTomadas(documento, chavesDoDocumento(documento), reservas);
  return novaChave({ tipo: 'banca', nome: '', tomadas });
}

function chaveParaInclusao(
  documento: DocumentoDaConfiguracao,
  reservas: ReservasDeChaves & { readonly chaveSolicitada?: string },
): string {
  const tomadas = chavesTomadas(documento, chavesDoDocumento(documento), reservas);
  const solicitada = reservas.chaveSolicitada;
  return solicitada && !tomadas.has(solicitada) ? solicitada : chaveNova(documento, reservas);
}

export function incluirBanca(
  documento: DocumentoDaConfiguracao,
  lugar: Lugar,
  tipoBancaCodigo: string,
  reservas: ReservasDeChaves & { readonly chaveSolicitada?: string },
): DocumentoDaConfiguracao {
  return naLista(documento, lugar, (bancas) => [
    ...bancas,
    { chave: chaveParaInclusao(documento, reservas), tipoBancaCodigo },
  ]);
}

export function alterarBanca(
  documento: DocumentoDaConfiguracao,
  lugar: Lugar,
  chave: string,
  alterar: Alteracao,
): DocumentoDaConfiguracao {
  return naLista(documento, lugar, (bancas) => {
    const posicao = bancas.findIndex((banca) => banca.chave === chave);
    return bancas.map((banca, indice) => (indice === posicao ? alterar(banca) : banca));
  });
}

export function removerBanca(
  documento: DocumentoDaConfiguracao,
  lugar: Lugar,
  chave: string,
): DocumentoDaConfiguracao {
  return naLista(documento, lugar, (bancas) => {
    const posicao = bancas.findIndex((banca) => banca.chave === chave);
    return bancas.filter((_banca, indice) => indice !== posicao);
  });
}

export function alterarParametrosDoRecursoDaFase(
  documento: DocumentoDaConfiguracao,
  chave: string,
  alterar: (
    recurso: DocumentoDaConfiguracaoPropriedadesDoRecurso,
  ) => DocumentoDaConfiguracaoPropriedadesDoRecurso,
  ocorrencia = 0,
): DocumentoDaConfiguracao {
  return naRegraDeRecursoDaFase(documento, chave, alterar, ocorrencia);
}

export function alterarParametrosDoRecursoDaEtapa(
  documento: DocumentoDaConfiguracao,
  chave: string,
  posicao: number | { readonly posicao: number; readonly ocorrencia: number },
  alterar: (
    recurso: DocumentoDaConfiguracaoRecursoDaEtapa,
  ) => DocumentoDaConfiguracaoRecursoDaEtapa,
): DocumentoDaConfiguracao {
  return noRecursoDaEtapa(documento, chave, posicao, alterar);
}
