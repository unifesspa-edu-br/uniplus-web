import { causasSemRepeticaoExata } from '../recusas/causas-sem-repeticao-exata';
import { mensagemDaRecusaDaExigencia } from './mensagem-da-recusa-da-exigencia';
import { motivoDaRecusa, paginaDoErro, type ProblemDetails } from '@uniplus/shared-core/http';
import type { ExigenciasDoRascunho } from '../../processo-seletivo.models';
import { textoDaRecusaNoResumo } from '../recusas/texto-da-recusa-no-resumo';
import { recusaDaExigenciaDoServidor } from '../orientacao-da-recusa-do-dado';
import {
  caminhoDaRecusaDasExigencias,
  identificacaoNoCaminho,
  type CaminhoDaRecusaDasExigencias,
} from './caminho-da-recusa-das-exigencias';
import { exigenciasLocalizadas } from './consulta-das-exigencias';
import { nomesDasExigencias } from './nomes-das-exigencias';
import type { OrigemDaRegraEnviada } from './gravacao-das-exigencias';

export interface DestinoDaRecusa {
  readonly caminho: CaminhoDaRecusaDasExigencias | null;
  readonly identificacao: ReturnType<typeof identificacaoNoCaminho>;
}

export function resolverDestinoDaRecusa(
  campo: string,
  origens: readonly OrigemDaRegraEnviada[],
): DestinoDaRecusa {
  const caminho = caminhoDaRecusaDasExigencias(campo);
  return { caminho, identificacao: caminho && identificacaoNoCaminho(caminho, origens) };
}

interface CatalogosDoResumo {
  readonly tipos: ReadonlyMap<string, { readonly nome: string }>;
  readonly nomeDaFase: (codigo: string) => string;
}

const NOMES_DOS_CAMPOS: Readonly<Record<string, string>> = {
  'cardinalidade.quantidadeMinima': 'Quantidade mínima',
  forma: 'Como os documentos são combinados',
  'cardinalidade.distincao.criterioDeDistincao': 'Como distinguir as apresentações',
  'indeferimento.consequenciaDoDescumprimento': 'Se não for entregue',
  'indeferimento.basesLegais': 'Normas',
  itens: 'Documentos',
  'documento.exigenciaDeEnvioChave': 'Envio do arquivo',
  'documento.indeferimento.obrigatorio': 'Entrega',
  'documento.indeferimento.consequenciaDoDescumprimento': 'Se não for entregue',
  'documento.indeferimento.basesLegais': 'Normas',
  'documento.requisitos.prazoDeEmissao': 'Prazo de emissão',
  'documento.requisitos.validade': 'Validade do documento',
  'documento.requisitos.formatosPermitidos': 'Formatos aceitos',
  'documento.requisitos.tamanhoMaximoBytes': 'Tamanho máximo',
};

export function resumoDasRecusasDasExigencias(
  problema: ProblemDetails,
  destinos: readonly DestinoDaRecusa[],
  exigencias: ExigenciasDoRascunho,
  catalogos: CatalogosDoResumo,
): string[] {
  const errors = problema.errors;
  if (!errors?.length) return [explicacaoDaRaiz(problema)];
  return causasSemRepeticaoExata(problema).map((causa) => {
    const destino = destinos[errors.indexOf(causa)];
    const lugar = destino && lugarDaExigencia(destino, exigencias, catalogos);
    return textoDaCausa(problema, causa, lugar);
  });
}

function textoDaCausa(
  problema: ProblemDetails,
  causa: NonNullable<ProblemDetails['errors']>[number],
  lugar: string | undefined,
): string {
  return textoDaRecusaNoResumo({
    codigo: causa.code,
    mensagem: mensagemDaRecusaDaExigencia(causa),
    pagina: paginaDoErro(problema, causa.code),
    lugar,
  });
}

function lugarDaExigencia(
  destino: DestinoDaRecusa,
  exigencias: ExigenciasDoRascunho,
  catalogos: CatalogosDoResumo,
): string | undefined {
  const { identificacao, caminho } = destino;
  if (!identificacao) return undefined;
  const localizadas = exigenciasLocalizadas(exigencias);
  const identificador =
    identificacao.identificadorDaExigenciaDeOrigem ?? identificacao.identificadorDaRegra;
  const item = localizadas.find((exigencia) => exigencia.identificadorNoRascunho === identificador);
  const nome = item && nomeDaExigencia(item, localizadas, catalogos);
  return nome ? lugarDoDocumento(nome, identificacao.campo) : lugarDaRegra(caminho);
}

function lugarDoDocumento(nome: string | undefined, campo: string): string | undefined {
  const rotulo = nomeDoCampo(campo);
  return nome && rotulo ? `${nome} — ${rotulo}` : nome;
}

function nomeDaExigencia(
  item: ReturnType<typeof exigenciasLocalizadas>[number],
  localizadas: ReturnType<typeof exigenciasLocalizadas>,
  catalogos: CatalogosDoResumo,
): string | undefined {
  const nome =
    catalogos.tipos.get(item.documento.tipoDocumentoId)?.nome ?? item.documento.tipoDocumentoNome;
  const iguais = exigenciasDoMesmoTipo(item, localizadas);
  if (!nome || iguais.length < 2) return nome;
  const nomes = nomesDasExigencias(
    iguais.filter((outra) => outra.documento.faseCodigo === item.documento.faseCodigo),
    () => nome,
  );
  return `${nomes.get(item.identificadorNoRascunho)} — ${catalogos.nomeDaFase(item.documento.faseCodigo)}`;
}

function exigenciasDoMesmoTipo(
  item: ReturnType<typeof exigenciasLocalizadas>[number],
  localizadas: ReturnType<typeof exigenciasLocalizadas>,
) {
  return localizadas.filter(
    (outra) => outra.documento.tipoDocumentoId === item.documento.tipoDocumentoId,
  );
}

function explicacaoDaRaiz(problema: ProblemDetails): string {
  return recusaDaExigenciaDoServidor({ code: problema.code }) ?? motivoDaRecusa(problema);
}

function nomeDoCampo(campo: string): string | undefined {
  return Object.entries(NOMES_DOS_CAMPOS).find(
    ([caminho]) =>
      campo === caminho || campo.startsWith(caminho + '.') || campo.startsWith(caminho + '['),
  )?.[1];
}

function lugarDaRegra(caminho: CaminhoDaRecusaDasExigencias | null): string | undefined {
  if (!caminho) return undefined;
  const posicoes = [caminho.indiceDaRegra, ...caminho.indicesDosItens];
  const regra = `Regra de comprovação ${posicoes.map((indice) => indice + 1).join('.')}`;
  const rotulo = nomeDoCampo(caminho.campo);
  return rotulo ? `${regra} — ${rotulo}` : regra;
}
