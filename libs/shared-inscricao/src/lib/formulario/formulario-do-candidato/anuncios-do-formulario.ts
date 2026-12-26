import { computed, linkedSignal, type WritableSignal } from '@angular/core';

import { proximoAviso, type AvisoAoLeitorDeTela } from '@uniplus/shared-ui/components';
import { VERDADEIRO } from './interpretador/logica';
import { textoDosDocumentosQueFaltam } from './documentos-que-faltam';
import { rotuloDoSubitem } from './pendencias-do-passo';
import {
  entradasDoPasso,
  type CampoNoPasso,
  type GrupoNoPasso,
  type PassoDoFormulario,
} from './passos-do-formulario';
import type { ListasComparadas, MudancaNaLista } from './mudancas-na-lista-de-documentos';
import { anuncioDasMudancas } from './textos-das-mudancas-na-lista';
import { anunciarMudancaDasModalidades, type ModalidadesAvaliadas } from './modalidades-avaliadas';

/** Os campos de um passo pelo código, com o rótulo e os que são de resposta obrigatória. */
export interface CamposDoPasso {
  readonly chave: string | null;
  readonly campos: ReadonlyMap<string, string>;
  readonly obrigatorios: ReadonlySet<string>;
}

interface PerguntaNoPasso {
  readonly codigo: string;
  readonly rotulo: string;
  readonly obrigatoria: boolean;
}

function subitensDoGrupo({ grupo, avaliado }: GrupoNoPasso): PerguntaNoPasso[] {
  const ordem = new Map(grupo.subitens.map((s) => [s.dadoCodigo, s.ordem]));
  return avaliado.ocorrencias.lista.flatMap((ocorrencia) =>
    ocorrencia.campos
      .filter((subitem) => subitem.regras.visivel === VERDADEIRO)
      .sort((a, b) => (ordem.get(a.dadoCodigo) ?? 0) - (ordem.get(b.dadoCodigo) ?? 0))
      .map((subitem) => ({
        codigo: `${grupo.codigo}.${ocorrencia.id}.${subitem.dadoCodigo}`,
        rotulo: rotuloDoSubitem(grupo, subitem),
        obrigatoria: subitem.regras.obrigatorio === VERDADEIRO,
      })),
  );
}

function perguntasDoPasso(passo: PassoDoFormulario): PerguntaNoPasso[] {
  return entradasDoPasso(passo).flatMap((entrada) =>
    entrada.tipo === 'campo' ? [perguntaDoCampo(entrada.campo)] : subitensDoGrupo(entrada.grupo),
  );
}

function perguntaDoCampo({ campo, avaliado }: CampoNoPasso): PerguntaNoPasso {
  return {
    codigo: campo.dadoCodigo,
    rotulo: campo.apresentacao.rotulo,
    obrigatoria: avaliado.regras.obrigatorio === VERDADEIRO,
  };
}

/** As perguntas que aparecem no passo, campos e subitens de grupo, para anunciar o que aparece e o que some. */
export function camposDoPasso(passo: PassoDoFormulario | null): CamposDoPasso {
  const perguntas = passo ? perguntasDoPasso(passo) : [];
  return {
    chave: passo?.chave ?? null,
    campos: new Map(perguntas.map((p) => [p.codigo, p.rotulo])),
    obrigatorios: new Set(perguntas.filter((p) => p.obrigatoria).map((p) => p.codigo)),
  };
}

function camposAusentesEm(
  antes: ReadonlyMap<string, string>,
  depois: ReadonlyMap<string, string>,
): [string, string][] {
  return [...depois].filter(([codigo]) => !antes.has(codigo));
}

const PERGUNTA_NOVA_OBRIGATORIA = 'Pergunta nova de resposta obrigatória.';

/** O mesmo texto em várias ocorrências do grupo é dito uma vez. */
function textos(entradas: readonly [string, string][]): string {
  return [...new Set(entradas.map(([, rotulo]) => rotulo))].join(', ');
}

/**
 * "Apareceu: X. Saiu: Y." quando as perguntas do passo mudam com uma resposta. Se o que apareceu é de
 * resposta obrigatória, avisa também que há pergunta nova a responder.
 */
function anunciarCampos(anteriores: CamposDoPasso, atuais: CamposDoPasso): string {
  const apareceram = camposAusentesEm(anteriores.campos, atuais.campos);
  const sairam = camposAusentesEm(atuais.campos, anteriores.campos);
  return [
    apareceram.length > 0 ? `Apareceu: ${textos(apareceram)}.` : '',
    apareceram.some(([codigo]) => atuais.obrigatorios.has(codigo)) ? PERGUNTA_NOVA_OBRIGATORIA : '',
    sairam.length > 0 ? `Saiu: ${textos(sairam)}.` : '',
  ]
    .filter((parte) => parte !== '')
    .join(' ');
}

/**
 * O anúncio ao recalcular o passo: nada na primeira montagem nem ao trocar de passo; no mesmo passo, o
 * que apareceu e saiu, e sem mudança nos campos o texto já dito fica até a próxima mudança.
 */
export function anuncioDaMudancaDeCampos(
  atuais: CamposDoPasso,
  anterior?: { readonly source: CamposDoPasso; readonly value: AvisoAoLeitorDeTela },
): AvisoAoLeitorDeTela {
  if (!anterior || anterior.source.chave !== atuais.chave) return proximoAviso('', anterior?.value);
  const texto = anunciarCampos(anterior.source, atuais);
  return texto === '' ? anterior.value : proximoAviso(texto, anterior.value);
}

export function anuncioDosCampos(
  passoAtual: () => PassoDoFormulario | null,
): WritableSignal<AvisoAoLeitorDeTela> {
  return linkedSignal<CamposDoPasso, AvisoAoLeitorDeTela>({
    source: computed(() => camposDoPasso(passoAtual())),
    computation: anuncioDaMudancaDeCampos,
  });
}

/** O que a avaliação da API decidiu e pode mudar com uma resposta: as modalidades e os documentos. */
export interface DecisaoDaAvaliacao {
  readonly modalidades: ModalidadesAvaliadas | null;
  readonly modalidadesDaSegundaOpcao: ModalidadesAvaliadas | null;
  /** A última mudança na lista de documentos: o mesmo objeto enquanto ela não muda outra vez. */
  readonly ultimaMudancaNaLista: ListasComparadas | null;
  readonly mudancasNaLista: readonly MudancaNaLista[];
  /** Quantos documentos obrigatórios faltam enviar; nulo enquanto a tela não os conta. */
  readonly documentosQueFaltam: number | null;
  /** Há documento obrigatório à espera do resultado da verificação. */
  readonly aguardaVerificacao: boolean;
}

/** O anúncio das modalidades de uma opção de curso, identificado quando há duas; vazio fica vazio. */
function naOpcao(opcao: string | null, anuncio: string): string {
  return opcao === null || anuncio === '' ? anuncio : `${opcao}: ${anuncio}`;
}

function mudancaDaPrimeiraOpcao(atual: DecisaoDaAvaliacao, antes: DecisaoDaAvaliacao): string {
  if (atual.modalidades === antes.modalidades) return '';
  return naOpcao(
    atual.modalidadesDaSegundaOpcao === null ? null : '1ª opção',
    anunciarMudancaDasModalidades(antes.modalidades, atual.modalidades),
  );
}

function mudancaDaSegundaOpcao(atual: DecisaoDaAvaliacao, antes: DecisaoDaAvaliacao): string {
  if (atual.modalidadesDaSegundaOpcao === antes.modalidadesDaSegundaOpcao) return '';
  return naOpcao(
    '2ª opção',
    anunciarMudancaDasModalidades(antes.modalidadesDaSegundaOpcao, atual.modalidadesDaSegundaOpcao),
  );
}

function mudancaDosDocumentos(atual: DecisaoDaAvaliacao, antes: DecisaoDaAvaliacao): string {
  if (atual.ultimaMudancaNaLista === antes.ultimaMudancaNaLista) return '';
  return anuncioDasMudancas(atual.mudancasNaLista);
}

/** Sem arquivo novo que explique o zero, como quando o documento deixa de ser pedido, não se diz que foi anexado. */
function mudancaDoQueFalta(
  atual: DecisaoDaAvaliacao,
  antes: DecisaoDaAvaliacao,
  exigenciasMudaram: boolean,
): string {
  const faltam = atual.documentosQueFaltam;
  if (faltam === null || antes.documentosQueFaltam === null) return '';
  if (faltam === antes.documentosQueFaltam) return '';
  if (faltam > 0) return `${textoDosDocumentosQueFaltam(faltam)}.`;
  return exigenciasMudaram
    ? 'Nenhum documento obrigatório falta enviar.'
    : 'Todos os documentos obrigatórios foram anexados.';
}

/** O arquivo recusado já é dito como documento que falta; o que deixou de ser pedido não foi verificado. */
function fimDaVerificacao(
  atual: DecisaoDaAvaliacao,
  antes: DecisaoDaAvaliacao,
  exigenciasMudaram: boolean,
): string {
  const terminou = antes.aguardaVerificacao && !atual.aguardaVerificacao;
  return terminou && atual.documentosQueFaltam === 0 && !exigenciasMudaram
    ? 'A verificação dos documentos obrigatórios terminou.'
    : '';
}

/**
 * Só o que mudou desta vez entra no anúncio: o de antes não volta a ser lido. A primeira avaliação não
 * é mudança.
 */
export function anunciarMudancaDaAvaliacao(
  atual: DecisaoDaAvaliacao,
  antes: DecisaoDaAvaliacao,
): string {
  const dosDocumentos = mudancaDosDocumentos(atual, antes);
  return [
    mudancaDaPrimeiraOpcao(atual, antes),
    mudancaDaSegundaOpcao(atual, antes),
    dosDocumentos,
    mudancaDoQueFalta(atual, antes, dosDocumentos !== ''),
    fimDaVerificacao(atual, antes, dosDocumentos !== ''),
  ]
    .filter((parte) => parte)
    .join(' ');
}
