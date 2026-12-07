import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import { valorExigido } from '../../shared/valor-exigido';
import { DadosDoAtoRequest, PublicarProcessoSeletivoRequest } from '@uniplus/shared-data/selecao';

import { WizardDraft } from '../../processo-seletivo.models';
import { mensagensDosAnexos } from '../../shared/anexos-do-edital/anexos-do-edital';
import { instanteDoCampo } from '../../shared/fuso-institucional';
import { SEM_CATALOGO, temFaseDeColetaInscricao } from './periodo-de-inscricao';

/** Texto vazio vira `null` — nulo é o que os dois campos de período recebem quando não se aplicam. */
/** O número do edital só viaja quando há texto; sem ele o campo é omitido, nunca vazio nem nulo. */
function numeroDoPedido(texto: string): { readonly numero?: string } {
  const limpo = texto.trim();
  return limpo === '' ? {} : { numero: limpo };
}

function inteiro(texto: string): number | null {
  const limpo = texto.trim();
  return /^\d+$/.test(limpo) ? Number(limpo) : null;
}

/**
 * Mensagens do que falta preencher localmente antes de tentar publicar: campo em branco nesta
 * própria tela, que nenhum passo anterior grava. Não substitui o checklist do servidor.
 */
export function mensagensDePublicacao(
  draft: WizardDraft,
  documentoEditalId: string | null,
  fasePorId: ReadonlyMap<string, TipoFaseDto> = SEM_CATALOGO,
  conferirAnexos = true,
): string[] {
  return [
    ...mensagensDoDocumentoDoEdital(documentoEditalId),
    ...periodoQuandoNecessario(draft, fasePorId),
    ...mensagensDosCamposDoAto(draft.publicacao.ato),
    ...excessosDeComprimento(draft.publicacao),
    ...(conferirAnexos ? mensagensDosAnexos(draft.publicacao.anexos) : []),
  ];
}

function periodoQuandoNecessario(
  draft: WizardDraft,
  fases: ReadonlyMap<string, TipoFaseDto>,
): string[] {
  return temFaseDeColetaInscricao(draft, fases)
    ? []
    : mensagensDoPeriodoDeInscricao(draft.publicacao);
}

function mensagensDoDocumentoDoEdital(documentoEditalId: string | null): string[] {
  return documentoEditalId === null
    ? ['Escolha o documento do edital confirmado que será publicado, na Identificação.']
    : [];
}

/** O período digitado, que só vale quando o cronograma não tem fase que colete inscrição. */
function mensagensDoPeriodoDeInscricao(publicacao: WizardDraft['publicacao']): string[] {
  const inicio = instanteDoCampo(publicacao.periodoInscricaoInicio);
  const fim = instanteDoCampo(publicacao.periodoInscricaoFim);
  const semFaseDeColeta = 'o cronograma não tem fase que colete inscrição pelo sistema.';
  const mensagens: string[] = [];

  if (inicio === null)
    mensagens.push(`Informe o início do período de inscrição — ${semFaseDeColeta}`);
  if (fim === null) mensagens.push(`Informe o fim do período de inscrição — ${semFaseDeColeta}`);
  if (inicio !== null && fim !== null && fim < inicio) {
    mensagens.push('O fim do período de inscrição não pode anteceder o início.');
  }
  return mensagens;
}

const MENSAGEM_DO_ANO_EM_BRANCO = 'Informe o ano do ato de publicação.';

/** O que falta no ano do ato, dito no campo; `null` quando o ano serve ao pedido. */
export function faltaDoAnoDoAto(ano: string): string | null {
  // `0` atravessa `inteiro()` como número válido e só o servidor o recusaria, depois da confirmação.
  const valor = inteiro(ano);
  return valor === null || valor <= 0 ? MENSAGEM_DO_ANO_EM_BRANCO : null;
}

/** Os campos do ato em branco, na ordem em que o formulário os apresenta. */
function mensagensDosCamposDoAto(ato: WizardDraft['publicacao']['ato']): string[] {
  const mensagens: string[] = [];
  if (!ato.orgao.trim()) mensagens.push('Informe o órgão do ato de publicação.');
  if (!ato.serie.trim()) mensagens.push('Informe a série do ato de publicação.');
  const faltaDoAno = faltaDoAnoDoAto(ato.ano);
  if (faltaDoAno !== null) mensagens.push(faltaDoAno);
  if (!ato.dataDoAto.trim()) mensagens.push('Informe a data do ato.');
  if (!ato.assinante.trim()) mensagens.push('Informe quem assina o ato.');
  if (!ato.tipoAtoCodigo.trim()) mensagens.push('Selecione o tipo do ato.');
  return mensagens;
}

/** Os comprimentos que o servidor recusa: limites de coluna, que a tela confere antes da confirmação. */
const COMPRIMENTO_MAXIMO: readonly {
  readonly campo: string;
  readonly rotulo: string;
  readonly maximo: number;
}[] = [
  { campo: 'numero', rotulo: 'O número do ato', maximo: 60 },
  { campo: 'orgao', rotulo: 'O órgão do ato', maximo: 200 },
  { campo: 'serie', rotulo: 'A série do ato', maximo: 100 },
  { campo: 'assinante', rotulo: 'O nome de quem assina o ato', maximo: 200 },
];

function excessosDeComprimento(publicacao: WizardDraft['publicacao']): readonly string[] {
  const valores: Readonly<Record<string, string>> = {
    numero: publicacao.numero,
    orgao: publicacao.ato.orgao,
    serie: publicacao.ato.serie,
    assinante: publicacao.ato.assinante,
  };

  return COMPRIMENTO_MAXIMO.filter(
    ({ campo, maximo }) => (valores[campo] ?? '').trim().length > maximo,
  ).map(
    ({ rotulo, maximo }) => `${rotulo} passa de ${maximo} caracteres, que é o limite do registro.`,
  );
}

/** Os dados do ato como o contrato os pede: sem espaços nas pontas e o ano como número. */
function comoDadosDoAto(ato: WizardDraft['publicacao']['ato']): DadosDoAtoRequest {
  return {
    orgao: ato.orgao.trim(),
    serie: ato.serie.trim(),
    ano: valorExigido(inteiro(ato.ano), 'o ano do ato de publicação'),
    dataDoAto: ato.dataDoAto.trim(),
    assinante: ato.assinante.trim(),
    tipoAtoCodigo: ato.tipoAtoCodigo.trim(),
  };
}

/**
 * O período de inscrição digitado só vale sem fase que colete inscrição; o valor que não se aplica
 * vai `null` explícito, nunca omitido (ver `temFaseDeColetaInscricao`).
 */
function periodoDeInscricaoDoPedido(
  draft: WizardDraft,
  fasePorId: ReadonlyMap<string, TipoFaseDto>,
) {
  const { periodoInscricaoInicio, periodoInscricaoFim } = draft.publicacao;
  const temFase = temFaseDeColetaInscricao(draft, fasePorId);
  return {
    periodoInscricaoInicio: temFase ? null : instanteDoCampo(periodoInscricaoInicio),
    periodoInscricaoFim: temFase ? null : instanteDoCampo(periodoInscricaoFim),
  };
}

/**
 * Monta o pedido de publicação. Chamar só depois de `mensagensDePublicacao` devolver vazio: não
 * revalida os campos do ato, que o contrato exige sempre presentes.
 */
export function comoComandoDePublicacao(
  draft: WizardDraft,
  documentoEditalId: string,
  fasePorId: ReadonlyMap<string, TipoFaseDto> = SEM_CATALOGO,
): PublicarProcessoSeletivoRequest {
  const { publicacao } = draft;
  return {
    ...numeroDoPedido(publicacao.numero),
    ...periodoDeInscricaoDoPedido(draft, fasePorId),
    documentoEditalId,
    ato: comoDadosDoAto(publicacao.ato),
  };
}
