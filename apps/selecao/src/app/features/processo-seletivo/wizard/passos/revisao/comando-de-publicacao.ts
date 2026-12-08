import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import { valorExigido } from '../../shared/valor-exigido';
import { DadosDoAtoRequest, PublicarProcessoSeletivoRequest } from '@uniplus/shared-data/selecao';

import { WizardDraft } from '../../processo-seletivo.models';
import { mensagensDosAnexos } from '../../shared/anexos-do-edital/anexos-do-edital';
import { instanteDoCampo } from '../../shared/fuso-institucional';
import { SEM_CATALOGO, temFaseDeColetaInscricao } from './periodo-de-inscricao';

/** Texto vazio vira `null` — nulo é o que os dois campos de período recebem quando não se aplicam. */
/** O número do edital só viaja quando há texto; sem ele o campo é omitido, nunca vazio nem nulo. */
export function numeroDoPedido(texto: string): { readonly numero?: string } {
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
    ? ['Escolha o documento do edital confirmado que será publicado.']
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

type Ato = WizardDraft['publicacao']['ato'];
const MENSAGENS_DOS_CAMPOS: Record<keyof Ato, string> = {
  orgao: 'Informe o órgão do ato de publicação.',
  serie: 'Informe a série do ato de publicação.',
  ano: MENSAGEM_DO_ANO_EM_BRANCO,
  dataDoAto: 'Informe a data do ato.',
  assinante: 'Informe quem assina o ato.',
  tipoAtoCodigo: 'Selecione o tipo do ato.',
};
export const CAMPOS_DO_ATO: readonly (keyof Ato)[] = [
  'orgao',
  'serie',
  'ano',
  'dataDoAto',
  'assinante',
  'tipoAtoCodigo',
];

export function faltaDoCampoDoAto(campo: keyof Ato, valor: string): string | null {
  if (campo === 'ano') return faltaDoAnoDoAto(valor);
  return valor.trim() ? null : MENSAGENS_DOS_CAMPOS[campo];
}

function mensagensDosCamposDoAto(ato: Ato): string[] {
  return CAMPOS_DO_ATO.flatMap((campo) => faltaDoCampoDoAto(campo, ato[campo]) ?? []);
}

/** Os comprimentos que o servidor recusa: limites de coluna, que a tela confere antes da confirmação. */
const COMPRIMENTO_MAXIMO: Partial<
  Record<
    keyof Ato | 'numero',
    {
      readonly rotulo: string;
      readonly maximo: number;
    }
  >
> = {
  numero: { rotulo: 'O número do ato', maximo: 60 },
  orgao: { rotulo: 'O órgão do ato', maximo: 200 },
  serie: { rotulo: 'A série do ato', maximo: 100 },
  assinante: { rotulo: 'O nome de quem assina o ato', maximo: 200 },
};

export function excessoDeComprimento(campo: keyof Ato | 'numero', valor: string): string | null {
  const limite = COMPRIMENTO_MAXIMO[campo];
  if (limite === undefined || valor.trim().length <= limite.maximo) return null;
  return `${limite.rotulo} passa de ${limite.maximo} caracteres, que é o limite do registro.`;
}

function excessosDeComprimento(publicacao: WizardDraft['publicacao']): readonly string[] {
  const campos = ['numero', 'orgao', 'serie', 'assinante'] as const;
  return campos.flatMap((campo) => {
    const valor = campo === 'numero' ? publicacao.numero : publicacao.ato[campo];
    return excessoDeComprimento(campo, valor) ?? [];
  });
}

/** Os dados do ato como o contrato os pede: sem espaços nas pontas e o ano como número. */
export function comoDadosDoAto(ato: WizardDraft['publicacao']['ato']): DadosDoAtoRequest {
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
