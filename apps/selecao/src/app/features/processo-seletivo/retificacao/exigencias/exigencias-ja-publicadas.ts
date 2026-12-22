import { computed, inject } from '@angular/core';
import type { TipoDocumentoDto } from '@uniplus/shared-data/configuracao';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoExigencia,
} from '@uniplus/shared-data/selecao';

import { exigenciasDoDocumento } from '../../wizard/documento/exigencias/leitura-das-exigencias-do-documento';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import type { ExigenciaForaDoRascunho } from '../../wizard/passos/fase/documentos/envio-da-exigencia.service';
import {
  exigenciasCobradas,
  type ExigenciaCobrada,
} from '../../wizard/shared/exigencias/envio-em-outra-exigencia';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import {
  nomeDaExigencia,
  nomeDoDocumento,
  type ContextoDoNomeDaExigencia,
} from './nome-da-exigencia';

/**
 * As exigências publicadas que continuam na retificação, na forma que a escolha do envio compara
 * com as do rascunho: o tipo de documento pelo identificador do cadastro, e não pelo código.
 */
function exigenciasJaPublicadas(
  documento: DocumentoDaConfiguracao,
  incluidas: ReadonlySet<string>,
  tipos: readonly TipoDocumentoDto[],
  contexto: ContextoDoNomeDaExigencia,
): readonly ExigenciaForaDoRascunho[] {
  const leitura = exigenciasDoDocumento(documento);
  if (!leitura.ok) return [];
  const noDocumento = documento.documentosExigidos?.exigencias ?? [];
  return exigenciasCobradas(leitura.exigencias).flatMap((item) => {
    const publicada = noDocumento.find(({ chave }) => chave === item.documento.chave);
    if (!publicada || incluidas.has(publicada.chave)) return [];
    return [publicadaNaEscolha(item, publicada, tipos, contexto)];
  });
}

function publicadaNaEscolha(
  item: ExigenciaCobrada,
  publicada: DocumentoDaConfiguracaoExigencia,
  tipos: readonly TipoDocumentoDto[],
  contexto: ContextoDoNomeDaExigencia,
): ExigenciaForaDoRascunho {
  const nome = nomeDoDocumento(nomeDaExigencia(publicada, tipos, contexto));
  return { item: comTipoDoCadastro(item, tipos), nome: `${nome}, já publicado` };
}

function comTipoDoCadastro(
  item: ExigenciaCobrada,
  tipos: readonly TipoDocumentoDto[],
): ExigenciaCobrada {
  const tipo = tipos.find(({ codigo }) => codigo === item.documento.tipoDocumentoCodigo);
  if (!tipo) return item;
  return { ...item, documento: { ...item.documento, tipoDocumentoId: tipo.id } };
}

/** O que a inclusão na retificação entrega à escolha do envio. */
export function fornecerExigenciasJaPublicadas() {
  const edicao = inject(RetificacaoEmEdicao);
  const catalogo = inject(CatalogoDeDocumentos);
  const publicadas = computed(() => daEdicao(edicao, catalogo.tiposDocumento()));
  return () => publicadas();
}

function daEdicao(edicao: RetificacaoEmEdicao, tipos: readonly TipoDocumentoDto[]) {
  const documento = edicao.documento();
  if (!documento) return [];
  const incluidas = edicao.alteracoesDasExigencias().novas.exigencias;
  return exigenciasJaPublicadas(
    documento,
    new Set(incluidas.map(({ chave }) => chave)),
    tipos,
    edicao.contextoDoNomeDasExigencias(),
  );
}
