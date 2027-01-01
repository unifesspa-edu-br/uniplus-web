import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { periodoLegivel } from '../data-legivel-da-retificacao';
import { encontrarParte, listarDatas, type ParteDaData } from '../datas-da-retificacao';
import { identidadeDaParte } from '../identidade-da-parte';
import { SEM_NOME_NO_CATALOGO } from '../nome-da-fase';
import {
  partesComOutrosDados,
  type EtapaDoArquivo,
  type FaseDoArquivo,
} from './dados-alterados-da-parte';
import { linhaDaOrdem, MUDANCA_DE_ORDEM } from './ordem-no-resumo';
import {
  novos,
  retirados,
  situacao,
  situacaoComDetalhes,
  type NomesDosCadastros,
  type SituacaoNoArquivo,
} from './situacao-no-arquivo';

type Documento = DocumentoDaConfiguracao;

const fasesDe = (documento: Documento): readonly FaseDoArquivo[] =>
  documento.cronograma?.fases ?? [];
const etapasDe = (documento: Documento): readonly EtapaDoArquivo[] => documento.etapas ?? [];
const chaveDaParte = ({ chave }: { readonly chave: string }) => chave;

const LEITURA_DAS_FASES = { lista: 'cronograma.fases', partes: fasesDe, nome: nomeDaFase };
const LEITURA_DAS_ETAPAS = { lista: 'etapas', partes: etapasDe, nome: nomeDaEtapa };

export function mudancasDasFases(
  publicado: Documento,
  arquivo: Documento,
  { rotulos, unidade }: NomesDosCadastros,
): SituacaoNoArquivo[] {
  const fases = { antes: fasesDe(publicado), depois: fasesDe(arquivo), chave: chaveDaParte };
  const leitura = { ...LEITURA_DAS_FASES, modalidades: rotulos, unidade };
  return [
    situacao('Incluídas', novos(fases).map(comPeriodo(arquivo, 'fase', nomeDaFase))),
    situacao('Retiradas', retirados(fases).map(nomeDaFase)),
    situacao(MUDANCA_DE_ORDEM, linhaDaOrdem('das fases', fases, nomeDaFase)),
    situacaoComDetalhes('Alteradas', partesComOutrosDados(publicado, arquivo, leitura)),
  ];
}

/** A etapa sem data acontece dentro da fase dela, o que é comum; a fase é que precisa de data. */
function comPeriodo<T extends { chave: string }>(
  arquivo: Documento,
  parte: ParteDaData,
  nome: (item: T) => string,
): (item: T) => string {
  const datas = listarDatas(arquivo);
  return (item) => {
    const periodo = encontrarParte({ parte, chave: item.chave }, datas);
    if (parte === 'etapa' && !periodo?.inicio && !periodo?.fim)
      return `${nome(item)}, sem data própria`;
    return `${nome(item)}: ${periodoLegivel(periodo?.inicio, periodo?.fim)}`;
  };
}

export function mudancasDasEtapas(
  publicado: Documento,
  arquivo: Documento,
  { rotulos, unidade }: NomesDosCadastros,
): SituacaoNoArquivo[] {
  const etapas = { antes: etapasDe(publicado), depois: etapasDe(arquivo), chave: chaveDaParte };
  const leitura = { ...LEITURA_DAS_ETAPAS, modalidades: rotulos, unidade };
  return [
    situacao('Incluídas', novos(etapas).map(comPeriodo(arquivo, 'etapa', etapaComFase(arquivo)))),
    situacao('Retiradas', retirados(etapas).map(etapaComFase(publicado))),
    situacao('Mudam de fase', mudancasDeFase(publicado, arquivo)),
    situacao(MUDANCA_DE_ORDEM, linhaDaOrdem('das etapas', etapas, nomeDaEtapa)),
    situacaoComDetalhes('Alteradas', partesComOutrosDados(publicado, arquivo, leitura)),
  ];
}

function mudancasDeFase(publicado: Documento, arquivo: Documento): string[] {
  return (arquivo.etapas ?? []).flatMap((etapa) => {
    const anterior = publicado.etapas?.find(({ chave }) => chave === etapa.chave);
    if (!anterior || anterior.faseChave === etapa.faseChave) return [];
    const antes = nomeDaFaseDaEtapa(publicado, anterior);
    return `${nomeDaEtapa(etapa)}: passa da fase ${antes} para a fase ${nomeDaFaseDaEtapa(arquivo, etapa)}`;
  });
}

function etapaComFase(documento: Documento): (etapa: EtapaDoArquivo) => string {
  return (etapa) => `${nomeDaEtapa(etapa)} — fase ${nomeDaFaseDaEtapa(documento, etapa)}`;
}

function nomeDaEtapa(etapa: EtapaDoArquivo): string {
  return identidadeDaParte('etapa', etapa).nome;
}

function nomeDaFaseDaEtapa(documento: Documento, etapa: EtapaDoArquivo): string {
  const fase = documento.cronograma?.fases?.find(({ chave }) => chave === etapa.faseChave);
  return fase ? identidadeDaParte('fase', fase).nome : 'não informada';
}

export function nomeDaFase(fase: FaseDoArquivo): string {
  return fase.tipoFaseNome === SEM_NOME_NO_CATALOGO
    ? `Fase ${SEM_NOME_NO_CATALOGO}`
    : identidadeDaParte('fase', fase).nome;
}
