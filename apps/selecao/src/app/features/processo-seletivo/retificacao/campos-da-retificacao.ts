import { CAMPO_CICLOS_NOVOS, indiceDoCiclo } from './recusa-de-ciclo-novo';
import {
  nomeCompletoDaExigencia,
  nomeDaExigencia,
  type ContextoDoNomeDaExigencia,
} from './exigencias/nome-da-exigencia';
import type { TipoDocumentoDto } from '@uniplus/shared-data/configuracao';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { chavesDoPonteiro, identificadorDaExigencia } from './exigencias/recusas-por-exigencia';
import {
  listarDatas,
  ponteiroDaParte,
  type CampoDaData,
  type DatasDaParte,
} from './datas-da-retificacao';

const CAMPOS: Record<string, { nome: string; id: string }> = {
  '/identificacao/identificadorLegivel': {
    nome: 'Identificador do processo',
    id: 'retificacao-identificador',
  },
  [CAMPO_CICLOS_NOVOS]: { nome: 'Novos ciclos de recurso', id: 'retificacao-ciclos-novos' },
  documentosIncluidos: { nome: 'Documentos incluídos', id: 'alterar-documentos-exigidos' },
  motivo: { nome: 'Motivo da retificação', id: 'retificacao-motivo' },
  numero: { nome: 'Número do edital (opcional)', id: 'retificacao-numero' },
  periodoInscricaoInicio: {
    nome: 'Início das inscrições',
    id: 'retificacao-periodoInscricaoInicio',
  },
  periodoInscricaoFim: { nome: 'Fim das inscrições', id: 'retificacao-periodoInscricaoFim' },
  'ato.tipoAtoCodigo': { nome: 'Tipo de ato', id: 'retificacao-tipoAtoCodigo' },
  'ato.orgao': { nome: 'Órgão', id: 'retificacao-orgao' },
  'ato.serie': { nome: 'Série', id: 'retificacao-serie' },
  'ato.ano': { nome: 'Ano', id: 'retificacao-ano' },
  'ato.dataDoAto': { nome: 'Data do ato', id: 'retificacao-dataDoAto' },
  'ato.assinante': { nome: 'Assinante', id: 'retificacao-assinante' },
  documentoEditalId: { nome: 'Edital de retificação', id: 'retificacao-edital' },
  anexos: { nome: 'Anexos', id: 'retificacao-anexos' },
};
CAMPOS['/periodoInscricaoInicio'] = CAMPOS['periodoInscricaoInicio'];
CAMPOS['/periodoInscricaoFim'] = CAMPOS['periodoInscricaoFim'];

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
  nomes: { contexto: ContextoDoNomeDaExigencia; tipos: readonly TipoDocumentoDto[] },
): { nome: string; id: string; idAlternativo?: string } | null {
  if (CAMPOS[campo]) return CAMPOS[campo];
  if (indiceDoCiclo(campo) !== null) return CAMPOS[CAMPO_CICLOS_NOVOS];
  if (campo === '/documentosExigidos' || campo.startsWith('/documentosExigidos/'))
    return dadosDaExigencia(campo, documento, nomes);
  const data = dadosDaData(campo, documento) ?? dadosDaEtapa(campo, documento);
  if (data) return data;
  const anexo = /^anexos\[(\d+)\]\.(nome|documentoId)$/.exec(campo);
  return anexo ? dadosDoAnexo(Number(anexo[1]), anexo[2], arquivos) : null;
}
function dadosDaEtapa(campo: string, documento: DocumentoDaConfiguracao | null) {
  const parte =
    documento &&
    listarDatas(documento).find(
      (item) => item.parte === 'etapa' && campo === `${ponteiroDaParte(item)}/faseCodigo`,
    );
  return parte ? { nome: nomeDaParte(parte), id: `retificacao-parte-${parte.chave}` } : null;
}
const NOMES_DAS_EXIGENCIAS: Record<string, string> = {
  obrigatorio: 'entrega obrigatória',
  tipoDocumentoCodigo: 'tipo de documento',
  faseChave: 'fase',
  formularioCodigo: 'formulário',
  exigenciaDeEnvioChave: 'envio do arquivo',
  regrasDeComprovacao: 'regra de comprovação',
  chave: 'identificação do documento',
  tipoDocumentoNome: 'nome do tipo de documento',
  tipoDocumentoCategoria: 'categoria do documento',
  classificacaoProtecao: 'classificação de proteção',
  finalidadeTratamento: 'finalidade do tratamento',
  hipoteseLegal: 'hipótese legal',
  dadosComprovados: 'dados comprovados',
  etapaChave: 'etapa',
  aplicabilidade: 'aplicabilidade',
  aplicabilidadeRotulo: 'aplicabilidade',
  consequenciaDoDescumprimento: 'consequência do descumprimento',
  consequenciaDoDescumprimentoRotulo: 'consequência do descumprimento',
  condicoes: 'condições',
  basesLegais: 'normas',
  formatosPermitidos: 'formatos permitidos',
  tamanhoMaximoBytes: 'tamanho máximo do arquivo',
  formatosHerdados: 'formatos herdados do tipo',
  tamanhoHerdado: 'tamanho herdado do tipo',
  prazoDeEmissao: 'prazo de emissão',
  validade: 'validade',
};
export function nomeDoCampoDaExigencia(campo: string): string {
  const parte = campo.split('/').find((trecho) => NOMES_DAS_EXIGENCIAS[trecho]);
  return parte ? NOMES_DAS_EXIGENCIAS[parte] : '';
}
function dadosDaExigencia(
  campo: string,
  documento: DocumentoDaConfiguracao | null,
  nomes: { contexto: ContextoDoNomeDaExigencia; tipos: readonly TipoDocumentoDto[] },
) {
  if (!documento) return { nome: 'Documentos exigidos', id: 'alterar-documentos-exigidos' };
  const chave = chavesDoPonteiro(campo, documento)[0];
  const exigencia = documento.documentosExigidos?.exigencias?.find((item) => item.chave === chave);
  if (!exigencia) return { nome: 'Documentos exigidos', id: 'alterar-documentos-exigidos' };
  return dadosDaExigenciaIdentificada(campo, exigencia, nomes);
}
function dadosDaExigenciaIdentificada(
  campo: string,
  exigencia: import('@uniplus/shared-data/selecao').DocumentoDaConfiguracaoExigencia,
  nomes: { contexto: ContextoDoNomeDaExigencia; tipos: readonly TipoDocumentoDto[] },
) {
  const nome = nomeCompletoDaExigencia(nomeDaExigencia(exigencia, nomes.tipos, nomes.contexto));
  return {
    nome: `Documento exigido: ${nome}${sufixoDoCampo(campo)}`,
    id: identificadorDaExigencia(exigencia.chave),
    idAlternativo: 'alterar-documentos-exigidos',
  };
}
function sufixoDoCampo(campo: string): string {
  const parte = nomeDoCampoDaExigencia(campo);
  return parte ? ` — ${parte}` : '';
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
