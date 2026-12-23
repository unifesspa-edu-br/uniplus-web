import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import { identidadeDaParte } from '../identidade-da-parte';
import { ordemQueMuda } from './ordem-no-resumo';
import type { NomesDosCadastros } from './situacao-no-arquivo';

type Documento = DocumentoDaConfiguracao;
type Banca = DocumentoDaConfiguracaoBanca;

interface Lugar {
  readonly chave: string;
  readonly nome: string;
  readonly bancas: readonly Banca[];
}

/**
 * A API numera as bancas do mesmo tipo em cada fase e etapa pela posição, e o número as identifica.
 * Entre tipos diferentes a ordem não tem efeito.
 */
export function linhasDaOrdemDasBancas(
  publicado: Documento,
  arquivo: Documento,
  nomes: NomesDosCadastros,
): string[] {
  const anteriores = new Map(lugares(publicado).map((lugar) => [lugar.chave, lugar.bancas]));
  return lugares(arquivo).flatMap((lugar) =>
    linhasDoLugar(lugar, anteriores.get(lugar.chave) ?? [], nomes),
  );
}

function linhasDoLugar(
  { nome, bancas }: Lugar,
  anteriores: readonly Banca[],
  nomes: NomesDosCadastros,
): string[] {
  const umaDeCadaTipo = new Map(bancas.map((banca) => [banca.tipoBancaCodigo, banca]));
  return [...umaDeCadaTipo.values()].flatMap((banca) => {
    const doTipo = ({ tipoBancaCodigo }: Banca) => tipoBancaCodigo === banca.tipoBancaCodigo;
    const ordem = ordemDosNumeros(anteriores.filter(doTipo), bancas.filter(doTipo));
    return ordem ? [`${nomes.banca(banca)}, ${nome}: ${ordem}`] : [];
  });
}

function ordemDosNumeros(antes: readonly Banca[], depois: readonly Banca[]): string | undefined {
  const chave = (banca: Banca) => banca.chave;
  const numero = (banca: Banca) =>
    `${antes.findIndex((outra) => outra.chave === banca.chave) + 1}ª`;
  const ordem = ordemQueMuda({ antes, depois, chave }, numero);
  return (
    ordem &&
    `a ordem das bancas muda: antes, ${ordem.antes.join(', ')}; agora, ${ordem.agora.join(', ')}`
  );
}

function lugares(documento: Documento): Lugar[] {
  const fases = (documento.cronograma?.fases ?? []).map((fase) => ({
    chave: `fase ${fase.chave}`,
    nome: `fase ${identidadeDaParte('fase', fase, 'diferencas').nome}`,
    bancas: fase.bancasRequeridas ?? [],
  }));
  const etapas = (documento.etapas ?? []).map((etapa) => ({
    chave: `etapa ${etapa.chave}`,
    nome: `etapa ${identidadeDaParte('etapa', etapa, 'diferencas').nome}`,
    bancas: etapa.bancas ?? [],
  }));
  return [...fases, ...etapas];
}
