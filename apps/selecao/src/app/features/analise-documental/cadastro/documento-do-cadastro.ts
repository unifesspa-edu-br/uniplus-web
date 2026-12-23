import {
  SituacaoDaEntregaCodigo,
  type ArquivoDoDocumentoDto,
  type CadastroAbertoDto,
  type ItemDoCadastroDto,
} from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

import type { PontoEnviado } from './ponto-enviado';

/** Um documento do cadastro, pronto para a tela. */
export interface DocumentoDoCadastro extends PontoEnviado {
  /** Ausente na exigência facultativa sem arquivo. */
  readonly itemId?: string;
  readonly chave: string;
  readonly exigencia: string;
  readonly pessoa: { readonly id: string; readonly rotulo: string } | null;
  /** A situação de entrega por escrito. */
  readonly entrega: string;
  readonly semAcesso: boolean;
  readonly arquivos: readonly ArquivoDoDocumentoDto[];
}

export function documentosDoCadastro(cadastro: CadastroAbertoDto): readonly DocumentoDoCadastro[] {
  return (cadastro.itens ?? []).map(documento);
}

function documento(item: ItemDoCadastroDto): DocumentoDoCadastro {
  const pessoa = item.pessoa ? { id: item.pessoa.ocorrenciaId, rotulo: item.pessoa.rotulo } : null;
  const exigencia = item.exigencia.nome;
  return {
    itemId: item.itemId,
    chave: item.itemId ?? `${item.exigencia.id}:${pessoa?.id ?? ''}`,
    exigencia,
    pessoa,
    titulo: pessoa ? `${exigencia}, ${pessoa.rotulo}` : exigencia,
    entrega: entregaPorEscrito(item),
    semAcesso: item.situacao.codigo === SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO,
    arquivos: item.arquivos ?? [],
    ...doReenvio(item),
  };
}

function doReenvio({ exigencia, pessoa, formularioCodigo, pedidosDeReenvio }: ItemDoCadastroDto) {
  return {
    exigenciaId: exigencia.id,
    ocorrenciaId: pessoa?.ocorrenciaId,
    formularioCodigo,
    pedidos: pedidosDeReenvio ?? [],
  };
}

function entregaPorEscrito(item: ItemDoCadastroDto): string {
  const { situacao, envio, dispensada, indefinida } = item;
  const naoEntregue = situacao.codigo === SituacaoDaEntregaCodigo.NAO_ENTREGUE;
  const entrega = naoEntregue ? 'Não apresentado' : situacao.rotulo;
  const enviado = envio ? `, enviado em ${formatarDataBr(envio.enviadoEm, 'datetime')}` : '';
  const ressalvas = [
    dispensada ? ' (exigência dispensada)' : '',
    indefinida ? ' (ainda não se sabe se a exigência vale)' : '',
  ];
  return `${entrega}${enviado}${ressalvas.join('')}`;
}

const SEM_PESSOA = 'Documentos do cadastro';

/** Os documentos sem pessoa primeiro, depois os de cada pessoa na ordem em que ela aparece. */
export function porPessoa<T extends DocumentoDoCadastro>(documentos: readonly T[]) {
  const pessoas = new Map<string, { id: string; rotulo: string; documentos: T[] }>([
    ['', { id: '', rotulo: SEM_PESSOA, documentos: [] }],
  ]);
  for (const documento of documentos) {
    const { id, rotulo } = documento.pessoa ?? { id: '', rotulo: SEM_PESSOA };
    const grupo = pessoas.get(id) ?? { id, rotulo, documentos: [] };
    grupo.documentos.push(documento);
    pessoas.set(id, grupo);
  }
  return [...pessoas.values()].filter((grupo) => grupo.documentos.length > 0);
}
