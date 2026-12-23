import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { segmentosDoPonteiro } from '../../wizard/documento/ponteiro/segmentos-do-ponteiro';
import { identidadeDaParte } from '../identidade-da-parte';
import { SEM_NOME_NO_CATALOGO } from '../nome-da-fase';
import { nomeDoFormulario } from '../nome-do-formulario';
import { nomeDoBloco } from './blocos-da-configuracao';
import type { NomesDosCadastros } from './situacao-no-arquivo';

type Documento = DocumentoDaConfiguracao;
type NomeDaBanca = NomesDosCadastros['banca'];
type Bancas = readonly Parameters<NomeDaBanca>[0][] | undefined;

/** O nome do item do arquivo a que uma recusa da API se refere, ou o do bloco em que ele está. */
export function nomeDaParteDoArquivo(
  ponteiro: string,
  documento: Documento,
  nomeDaBanca: NomeDaBanca,
): string | null {
  const leitura = segmentosDoPonteiro(ponteiro);
  if (!leitura.lido) return null;
  const [bloco = '', ...resto] = leitura.segmentos;
  return nomeDoItem(bloco, resto, documento, nomeDaBanca) ?? nomeDoBloco(bloco);
}

function nomeDoItem(
  bloco: string,
  resto: readonly string[],
  documento: Documento,
  nomeDaBanca: NomeDaBanca,
): string | null {
  if (bloco === 'formularios') return nomeNoFormulario(documento, Number(resto[0]));
  if (bloco === 'etapas') return nomeNaEtapa(documento, resto, nomeDaBanca);
  return bloco === 'cronograma' && resto[0] === 'fases'
    ? nomeNaFase(documento, resto.slice(1), nomeDaBanca)
    : null;
}

function nomeNoFormulario(documento: Documento, posicao: number): string | null {
  const formulario = documento.formularios?.[posicao];
  return formulario ? `Formulário: ${nomeDoFormulario(formulario.titulo)}` : null;
}

function nomeNaEtapa(
  documento: Documento,
  [posicao, lista, posicaoDaBanca]: readonly string[],
  nomeDaBanca: NomeDaBanca,
): string | null {
  const etapa = documento.etapas?.[Number(posicao)];
  if (!etapa) return null;
  const nome = identidadeDaParte('etapa', etapa).nome;
  const banca = lista === 'bancas' && nomeNaLista(etapa.bancas, posicaoDaBanca, nomeDaBanca);
  return banca ? `${banca}, etapa ${nome}` : `Etapa ${nome}`;
}

function nomeNaFase(
  documento: Documento,
  [posicao, lista, posicaoDaBanca]: readonly string[],
  nomeDaBanca: NomeDaBanca,
): string | null {
  const fase = documento.cronograma?.fases?.[Number(posicao)];
  if (!fase) return null;
  const semNome = fase.tipoFaseNome === SEM_NOME_NO_CATALOGO;
  const nome = semNome ? SEM_NOME_NO_CATALOGO : identidadeDaParte('fase', fase).nome;
  const banca =
    lista === 'bancasRequeridas' && nomeNaLista(fase.bancasRequeridas, posicaoDaBanca, nomeDaBanca);
  return banca ? `${banca}, fase ${nome}` : `Fase ${nome}`;
}

/** Bancas de mesmo nome no mesmo lugar se distinguem pela posição entre elas no arquivo. */
function nomeNaLista(
  bancas: Bancas,
  posicao: string | undefined,
  nomeDaBanca: NomeDaBanca,
): string | null {
  const banca = bancas?.[Number(posicao)];
  if (!bancas || !banca) return null;
  const nome = nomeDaBanca(banca);
  const iguais = bancas.filter((outra) => nomeDaBanca(outra) === nome);
  return iguais.length === 1 ? nome : `${nome} (${iguais.indexOf(banca) + 1}ª de ${iguais.length})`;
}
