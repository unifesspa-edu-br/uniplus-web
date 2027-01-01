import {
  SituacaoDaEntregaCodigo,
  type ArquivoDoDocumentoDto,
  type CadastroAbertoDto,
  type DadoDeclaradoDto,
  type ItemDoCadastroDto,
} from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

import { datasQuandoAceito, type CampoDeData } from '../../comum-das-bancas/datas-do-documento';
import type { CpfDoDono } from '../../comum-das-bancas/documento-a-decidir';
import { cpfDoDono, identificacaoDe } from './identificacao-do-documento';
import type { PontoEnviado } from './ponto-enviado';

/** Um documento do cadastro, pronto para a tela. */
export interface DocumentoDoCadastro extends PontoEnviado {
  /** Ausente na exigência facultativa sem arquivo. */
  readonly itemId?: string;
  readonly chave: string;
  readonly chaveSemItem: string;
  readonly exigencia: string;
  readonly pessoa: { readonly id: string; readonly rotulo: string } | null;
  /** A situação de entrega por escrito. */
  readonly entrega: string;
  /** O que avisar a quem decide; vazio quando não há o que avisar. Não impede a decisão. */
  readonly aviso: string;
  readonly semAcesso: boolean;
  readonly soParaConferir: boolean;
  readonly arquivos: readonly ArquivoDoDocumentoDto[];
  readonly arquivoReenviado: boolean;
  readonly datasQuandoAceito: readonly CampoDeData[];
  readonly cpfDoDono: CpfDoDono | null;
  readonly dadosComprovados: readonly DadoDeclaradoDto[];
}

export const AVISO_DE_VINCULO_NAO_VERIFICADO =
  'O vínculo desta pessoa com outro curso de graduação da Unifesspa não foi verificado. ' +
  'Não se sabe se este documento é exigido dela.';

export function documentosDoCadastro(cadastro: CadastroAbertoDto): readonly DocumentoDoCadastro[] {
  return (cadastro.itens ?? []).map((item) => documento(item, cadastro));
}

function documento(item: ItemDoCadastroDto, cadastro: CadastroAbertoDto): DocumentoDoCadastro {
  return {
    cpfDoDono: cpfDoDono(item, cadastro),
    dadosComprovados: item.dadosComprovados ?? [],
    ...identificacaoDe(item),
    entrega: entregaPorEscrito(item),
    aviso: item.vinculoNaoVerificado === true ? AVISO_DE_VINCULO_NAO_VERIFICADO : '',
    semAcesso: item.situacao.codigo === SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO,
    soParaConferir: item.soParaConferir === true,
    arquivos: item.arquivos ?? [],
    arquivoReenviado: item.arquivoReenviado === true,
    datasQuandoAceito: datasQuandoAceito(item),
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
  const { situacao, envio, obrigatoria, dispensada, indefinida } = item;
  const naoEntregue = situacao.codigo === SituacaoDaEntregaCodigo.NAO_ENTREGUE;
  const entrega = naoEntregue ? 'Não apresentado' : situacao.rotulo;
  const enviado = envio ? `, enviado em ${formatarDataBr(envio.enviadoEm, 'datetime')}` : '';
  const ressalvas = [
    obrigatoria ? '' : ' (documento facultativo)',
    dispensada ? ' (exigência dispensada)' : '',
    indefinida ? ' (ainda não se sabe se a exigência vale)' : '',
  ];
  return `${entrega}${enviado}${ressalvas.join('')}`;
}
