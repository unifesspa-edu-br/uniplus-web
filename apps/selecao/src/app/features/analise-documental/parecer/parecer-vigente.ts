import type { AbstractControl } from '@angular/forms';
import type { CadastroAbertoDto, ItemDoParecerDto } from '@uniplus/shared-data/selecao';

import type { DocumentoDoParecer } from './documento-do-parecer';
import type {
  FormularioDoParecer,
  ValoresDoDocumento,
  ValoresDoParecer,
} from './formulario-do-parecer';

const SEM_DECISAO: ValoresDoDocumento = {
  resultado: '',
  motivoId: '',
  texto: '',
  itensDoEdital: [],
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
  readonly retirados: readonly ItemDoParecerDto[];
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
  item: ItemDoParecerDto | undefined,
): ValoresDoDocumento {
  if (!item) return SEM_DECISAO;
  const { resultado, motivoId, texto, itensDoEdital } = item;
  return {
    resultado,
    motivoId: motivoOferecido(cadastro, motivoId),
    texto: texto ?? '',
    itensDoEdital,
  };
}

/**
 * As marcações de que o formulário parte: as gravadas em cada item. Sem gravação nenhuma, as do
 * parecer vigente; havendo, o item sem resposta está sem marcação.
 */
function conferenciaDePartida(cadastro: CadastroAbertoDto): ValoresDoParecer['conferencia'] {
  const doParecer = cadastro.rascunhoDaConferencia ? [] : cadastro.parecerVigente?.marcacoes;
  const marcas = new Map(doParecer?.map((marca) => [marca.chave, marca.resposta]));
  return Object.fromEntries(
    cadastro.itensDeConferencia.flatMap(({ chave, resposta }) => {
      const partida = resposta ?? marcas.get(chave);
      return partida ? [[chave, partida]] : [];
    }),
  );
}

/** O que já está registrado ou gravado, na forma dos campos; vazio quando não há nada. */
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

function perdeuMotivo(cadastro: CadastroAbertoDto, id: string | null): boolean {
  return id !== null && motivoOferecido(cadastro, id) === '';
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
