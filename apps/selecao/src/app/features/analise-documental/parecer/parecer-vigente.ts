import type { AbstractControl } from '@angular/forms';
import type { CadastroAbertoDto, ItemDoParecerRegistradoDto } from '@uniplus/shared-data/selecao';

import type { ValoresDoDocumento } from '../../comum-das-bancas/formulario-do-documento';
import type { DocumentoDoParecer } from './documento-do-parecer';
import type { FormularioDoParecer, ValoresDoParecer } from './formulario-do-parecer';

const SEM_DECISAO: ValoresDoDocumento = {
  resultado: '',
  motivoId: '',
  texto: '',
  itensDoEdital: [],
  itemEmDigitacao: '',
  dataDeEmissao: '',
  dataDeVencimento: '',
};

export const SEM_PARECER: ValoresDoParecer = {
  documentos: {},
  conferencia: {},
  motivoFavoravelId: '',
  textoDoAceite: '',
};

/** O que o parecer registrado diz e o cadastro atual já não comporta. */
export interface DivergenciasDoParecer {
  /** As decisões sobre documentos que saíram do cadastro. */
  readonly retirados: readonly ItemDoParecerRegistradoDto[];
  /** Os documentos cujo motivo registrado já não é oferecido. */
  readonly semMotivo: readonly string[];
  readonly aceiteSemMotivo: boolean;
  readonly conferenciaRetirada: boolean;
}

/** O motivo que já não é oferecido fica em branco, para a pessoa escolher outro. */
function motivoOferecido(cadastro: CadastroAbertoDto, id: string | null | undefined): string {
  const oferecido = cadastro.motivosDeDecisao.some((motivo) => motivo.motivoDeDecisaoId === id);
  return id && oferecido ? id : '';
}

function doDocumento(
  cadastro: CadastroAbertoDto,
  item: ItemDoParecerRegistradoDto | undefined,
): ValoresDoDocumento {
  if (!item) return SEM_DECISAO;
  const { resultado, motivoId, texto, itensDoEdital } = item;
  return {
    resultado,
    motivoId: motivoOferecido(cadastro, motivoId),
    texto: texto ?? '',
    itensDoEdital: itensDoEdital ?? [],
    itemEmDigitacao: '',
    ...datasRegistradas(item),
  };
}

function datasRegistradas({ dataDeEmissao, dataDeVencimento }: ItemDoParecerRegistradoDto) {
  return { dataDeEmissao: dataDeEmissao ?? '', dataDeVencimento: dataDeVencimento ?? '' };
}

/** As marcações de que o formulário parte são só as que a consulta traz em cada item. */
function conferenciaDePartida(cadastro: CadastroAbertoDto): ValoresDoParecer['conferencia'] {
  return Object.fromEntries(
    cadastro.itensDeConferencia.flatMap(({ chave, resposta }) =>
      resposta ? [[chave, resposta]] : [],
    ),
  );
}

/** O parecer registrado e as respostas que a consulta traz em cada item, na forma dos campos. */
export function valoresDoVigente(
  cadastro: CadastroAbertoDto,
  documentos: readonly DocumentoDoParecer[],
): ValoresDoParecer {
  const vigente = cadastro.parecerVigente;
  const itens = new Map(vigente?.itens.map((item) => [item.itemId, item]));
  const decisao = ({ itemId }: DocumentoDoParecer) =>
    [itemId, doDocumento(cadastro, itens.get(itemId))] as const;
  return {
    documentos: Object.fromEntries(documentos.map(decisao)),
    conferencia: conferenciaDePartida(cadastro),
    motivoFavoravelId: motivoOferecido(cadastro, vigente?.motivoFavoravelId),
    textoDoAceite: vigente?.textoDoAceite ?? '',
  };
}

function reporSeIntacto(campo: AbstractControl, valor: unknown): void {
  if (campo.pristine) campo.reset(valor);
}

/** O que a pessoa não alterou acompanha o parecer registrado; o que ela alterou fica. */
export function seguirOVigente(formulario: FormularioDoParecer, vigente: ValoresDoParecer): void {
  const { documentos, motivoFavoravelId, textoDoAceite } = formulario.controls;
  for (const [id, campo] of Object.entries(documentos.controls)) {
    reporSeIntacto(campo, vigente.documentos[id] ?? SEM_DECISAO);
  }
  reporSeIntacto(motivoFavoravelId, vigente.motivoFavoravelId);
  reporSeIntacto(textoDoAceite, vigente.textoDoAceite);
}

/** As decisões do parecer que o cadastro atual já não comporta como estavam. */
function divergenciasDasDecisoes(
  cadastro: CadastroAbertoDto,
  documentos: readonly DocumentoDoParecer[],
) {
  const itens = cadastro.parecerVigente?.itens ?? [];
  const titulos = new Map(documentos.map((documento) => [documento.itemId, documento.titulo]));
  const semMotivo = itens.filter(
    (item) => titulos.has(item.itemId) && perdeuMotivo(cadastro, item.motivoId),
  );
  return {
    retirados: itens.filter((item) => !titulos.has(item.itemId)),
    semMotivo: semMotivo.map((item) => titulos.get(item.itemId) ?? ''),
  };
}

function perdeuMotivo(cadastro: CadastroAbertoDto, id: string | null | undefined): boolean {
  return !!id && motivoOferecido(cadastro, id) === '';
}

export function divergenciasDoVigente(
  cadastro: CadastroAbertoDto,
  documentos: readonly DocumentoDoParecer[],
): DivergenciasDoParecer | null {
  const vigente = cadastro.parecerVigente;
  if (!vigente) return null;
  const divergencias = {
    ...divergenciasDasDecisoes(cadastro, documentos),
    aceiteSemMotivo: perdeuMotivo(cadastro, vigente.motivoFavoravelId),
    conferenciaRetirada: perdeuMarcacao(cadastro),
  };
  return haDivergencia(divergencias) ? divergencias : null;
}

function perdeuMarcacao({ parecerVigente, itensDeConferencia }: CadastroAbertoDto): boolean {
  const chaves = new Set(itensDeConferencia.map((item) => item.chave));
  return parecerVigente?.marcacoes.some((marca) => !chaves.has(marca.chave)) ?? false;
}

function haDivergencia(divergencias: DivergenciasDoParecer): boolean {
  const { retirados, semMotivo, aceiteSemMotivo, conferenciaRetirada } = divergencias;
  return retirados.length > 0 || semMotivo.length > 0 || aceiteSemMotivo || conferenciaRetirada;
}
