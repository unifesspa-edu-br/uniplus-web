import { CAMPO_CICLOS_NOVOS, indiceDoCiclo } from './recusa-de-ciclo-novo';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import {
  listarDatas,
  ponteiroDaParte,
  type CampoDaData,
  type DatasDaParte,
} from './datas-da-retificacao';

const CAMPOS: Record<string, { nome: string; id: string }> = {
  [CAMPO_CICLOS_NOVOS]: { nome: 'Novos ciclos de recurso', id: 'retificacao-ciclos-novos' },
  motivo: { nome: 'Motivo da retificação', id: 'retificacao-motivo' },
  numero: { nome: 'Número do edital (opcional)', id: 'retificacao-numero' },
  'ato.tipoAtoCodigo': { nome: 'Tipo de ato', id: 'retificacao-tipoAtoCodigo' },
  'ato.orgao': { nome: 'Órgão', id: 'retificacao-orgao' },
  'ato.serie': { nome: 'Série', id: 'retificacao-serie' },
  'ato.ano': { nome: 'Ano', id: 'retificacao-ano' },
  'ato.dataDoAto': { nome: 'Data do ato', id: 'retificacao-dataDoAto' },
  'ato.assinante': { nome: 'Assinante', id: 'retificacao-assinante' },
  documentoEditalId: { nome: 'Edital de retificação', id: 'retificacao-edital' },
  anexos: { nome: 'Anexos', id: 'retificacao-anexos' },
};

export function identificadorDaData(parte: DatasDaParte, campo: CampoDaData): string {
  return `retificacao-${parte.parte}-${parte.posicao}-${campo}`;
}
export function nomeDaParte(parte: Pick<DatasDaParte, 'parte' | 'nome'>, separador = ' '): string {
  return `${parte.parte === 'fase' ? 'Fase' : 'Etapa'}${separador}${parte.nome}`;
}
export function rotuloDaData(campo: CampoDaData): string {
  return campo === 'inicio' ? 'Início' : 'Fim';
}
export function nomeDaData(campo: CampoDaData): string {
  return rotuloDaData(campo).toLocaleLowerCase('pt-BR');
}
export function identificadorDoCampo(campo: string): string {
  return CAMPOS[campo]?.id ?? '';
}
export function identificadorDoAnexo(indice: number): string {
  return `retificacao-herdado-${indice}`;
}
export function dadosDoCampo(
  campo: string,
  documento: DocumentoDaConfiguracao | null,
  arquivos: ArquivosDaRetificacao,
): { nome: string; id: string; idAlternativo?: string } | null {
  if (CAMPOS[campo]) return CAMPOS[campo];
  if (indiceDoCiclo(campo) !== null) return CAMPOS[CAMPO_CICLOS_NOVOS];
  const data = dadosDaData(campo, documento);
  if (data) return data;
  const anexo = /^anexos\[(\d+)\]\.(nome|documentoId)$/.exec(campo);
  return anexo ? dadosDoAnexo(Number(anexo[1]), anexo[2], arquivos) : null;
}
function dadosDaData(campo: string, documento: DocumentoDaConfiguracao | null) {
  const parte =
    documento &&
    listarDatas(documento).find(
      (item) =>
        campo === `${ponteiroDaParte(item)}/inicio` || campo === `${ponteiroDaParte(item)}/fim`,
    );
  if (!parte) return null;
  const data = campo.endsWith('/inicio') ? 'inicio' : 'fim';
  return {
    nome: `${nomeDaParte(parte)}, ${nomeDaData(data)}`,
    id: identificadorDaData(parte, data),
  };
}
function dadosDoAnexo(indice: number, campo: string, arquivos: ArquivosDaRetificacao) {
  const herdados = arquivos.herdados();
  const arquivo = arquivos.novos.arquivos()[indice - herdados.length];
  const id =
    indice < herdados.length
      ? identificadorDoAnexo(indice)
      : campo === 'nome' && arquivo
        ? `pub-anexo-nome-${arquivo.id}`
        : 'pub-anexos';
  return { nome: campo === 'nome' ? 'Nome do anexo' : 'Anexo', id, idAlternativo: 'pub-anexos' };
}

export function nomeDoCampoDaRetificacao(campo: string): string {
  return CAMPOS[campo]?.nome ?? '';
}
