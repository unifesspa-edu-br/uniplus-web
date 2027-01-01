import {
  SituacaoDaEntregaCodigo,
  SituacaoDoArquivoNoReexameCodigo,
  SituacaoDoDocumentoNoReexameCodigo,
  type ArquivoReenviadoDto,
  type ConclusaoDoDocumentoDto,
  type ItemDoReexameDto,
  type RecusaDoDocumentoDto,
  type ReexameAbertoDto,
} from '@uniplus/shared-data/selecao';

import type { ArquivoNaBanca } from '../../comum-das-bancas/arquivos-do-documento.component';
import { datasPedidas } from '../../comum-das-bancas/datas-do-documento';
import type { DocumentoADecidir } from '../../comum-das-bancas/documento-a-decidir';
import { cpfDoDono, identificacaoDe } from '../cadastro/identificacao-do-documento';

const PESSOA_CANDIDATA = { id: 'candidata', rotulo: 'Pessoa candidata' } as const;

/** Um arquivo que não pode ser aberto, com o rótulo que a API envia para a situação. */
export interface ArquivoFechado {
  readonly arquivoId: string;
  readonly rotulo: string;
  readonly situacao: string;
}

/** Um documento reenviado; `arquivos` traz só os verificados, que podem ser abertos. */
export interface DocumentoDoReexame extends DocumentoADecidir {
  readonly situacaoDoReexame: ItemDoReexameDto['situacaoDoReexame'];
  readonly arquivosFechados: readonly ArquivoFechado[];
  readonly recusaAnterior: RecusaDoDocumentoDto | null;
  readonly conclusao: ConclusaoDoDocumentoDto | null;
}

export function documentosDoReexame(reexame: ReexameAbertoDto): readonly DocumentoDoReexame[] {
  return reexame.itens.map((item) => documentoDoReexame(item, reexame));
}

/** Só o documento pendente aceita decisão. */
export function estaPendente({ situacaoDoReexame }: DocumentoDoReexame): boolean {
  return situacaoDoReexame.codigo === SituacaoDoDocumentoNoReexameCodigo.PENDENTE;
}

/** Os títulos dos documentos que aguardam a verificação de segurança. */
export function titulosAguardando(reexame: ReexameAbertoDto): readonly string[] {
  return documentosDoReexame(reexame)
    .filter(
      ({ situacaoDoReexame }) =>
        situacaoDoReexame.codigo === SituacaoDoDocumentoNoReexameCodigo.AGUARDANDO_VERIFICACAO,
    )
    .map(({ titulo }) => titulo);
}

function documentoDoReexame(item: ItemDoReexameDto, reexame: ReexameAbertoDto): DocumentoDoReexame {
  const arquivos = item.arquivos ?? [];
  return {
    ...dadosDoDocumento(item, reexame),
    arquivos: abertos(arquivos),
    arquivosFechados: fechados(arquivos),
  };
}

function dadosDoDocumento(item: ItemDoReexameDto, reexame: ReexameAbertoDto) {
  const identificacao = identificacaoDe(item);
  return {
    ...identificacao,
    itemId: item.itemId,
    pessoa: identificacao.pessoa ?? PESSOA_CANDIDATA,
    entrega: item.situacao.rotulo,
    semAcesso: item.situacao.codigo === SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO,
    datasQuandoAceito: datasPedidas(item),
    cpfDoDono: cpfDoDono(item, reexame),
    dadosComprovados: item.dadosComprovados ?? [],
    ...situacaoDoReexame(item),
  };
}

function situacaoDoReexame(item: ItemDoReexameDto) {
  return {
    situacaoDoReexame: item.situacaoDoReexame,
    recusaAnterior: item.recusa ?? null,
    conclusao: item.conclusao ?? null,
  };
}

function abertos(arquivos: readonly ArquivoReenviadoDto[]): ArquivoNaBanca[] {
  return arquivos.filter(estaVerificado).map(arquivoAberto);
}

function fechados(arquivos: readonly ArquivoReenviadoDto[]): ArquivoFechado[] {
  return arquivos.filter((arquivo) => !estaVerificado(arquivo)).map(arquivoFechado);
}

function estaVerificado({ situacao }: ArquivoReenviadoDto): boolean {
  return situacao.codigo === SituacaoDoArquivoNoReexameCodigo.VERIFICADO;
}

function arquivoAberto({
  arquivoId,
  rotulo,
  formato,
  tamanhoBytes,
}: ArquivoReenviadoDto): ArquivoNaBanca {
  return { arquivoId, rotulo, formato, tamanhoBytes };
}

function arquivoFechado({ arquivoId, rotulo, situacao }: ArquivoReenviadoDto): ArquivoFechado {
  return { arquivoId, rotulo, situacao: situacao.rotulo };
}
