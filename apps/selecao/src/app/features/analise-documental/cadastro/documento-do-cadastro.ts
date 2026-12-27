import {
  SituacaoDaEntregaCodigo,
  type ArquivoDoDocumentoDto,
  type CadastroAbertoDto,
  type DadoDeclaradoDto,
  type ItemDoCadastroDto,
} from '@uniplus/shared-data/selecao';
import { formatCpfProgressive, formatarDataBr } from '@uniplus/shared-utils';

import { NOME_NAO_DISPONIVEL } from '../linha-do-cadastro';
import { datasQuandoAceito, type CampoDeData } from './datas-do-documento';
import type { PontoEnviado } from './ponto-enviado';

type PessoaDoCadastro = NonNullable<ItemDoCadastroDto['pessoa']>;

/** De quem é o documento e o CPF completo dessa pessoa. */
export interface CpfDoDono {
  readonly nome: string;
  readonly cpf: string;
}

/** Um documento do cadastro, pronto para a tela. */
export interface DocumentoDoCadastro extends PontoEnviado {
  /** Ausente na exigência facultativa sem arquivo. */
  readonly itemId?: string;
  readonly chave: string;
  readonly exigencia: string;
  readonly pessoa: { readonly id: string; readonly rotulo: string } | null;
  /** A situação de entrega por escrito. */
  readonly entrega: string;
  /** O que avisar a quem decide; vazio quando não há o que avisar. Não impede a decisão. */
  readonly aviso: string;
  readonly semAcesso: boolean;
  readonly soParaConferir: boolean;
  readonly arquivos: readonly ArquivoDoDocumentoDto[];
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
    datasQuandoAceito: datasQuandoAceito(item),
    ...doReenvio(item),
  };
}

function cpfDoDono({ pessoa }: ItemDoCadastroDto, cadastro: CadastroAbertoDto): CpfDoDono | null {
  const cpf = pessoa ? pessoa.cpf : cadastro.cpf;
  if (!cpf) return null;
  const nome = ehDaCandidata(pessoa, cadastro) ? nomeParaConferir(cadastro) : pessoa?.nome;
  const semNome = `${pessoa?.rotulo ?? 'pessoa candidata'}, ${NOME_NAO_DISPONIVEL}`;
  return { nome: nome ?? semNome, cpf: formatCpfProgressive(cpf) };
}

/** Sem pessoa, ou no grupo familiar com o CPF e um dos nomes do cadastro. */
export function ehDaCandidata(
  pessoa: ItemDoCadastroDto['pessoa'],
  { cpf, nome, nomeCivil, nomeSocial }: CadastroAbertoDto,
): boolean {
  if (!pessoa) return true;
  return (
    !!cpf &&
    !!pessoa.nome &&
    pessoa.cpf === cpf &&
    [nome, nomeCivil, nomeSocial].includes(pessoa.nome)
  );
}

/** O documento pode trazer o nome civil: com nome social, os dois aparecem. */
function nomeParaConferir({ nome, nomeSocial, nomeCivil }: CadastroAbertoDto) {
  return nomeSocial && nomeCivil ? `${nomeSocial} (nome civil: ${nomeCivil})` : nome;
}

/** A referência da pessoa só é única dentro do grupo do formulário. */
export function idDaPessoa({ grupoCodigo, ocorrenciaId }: PessoaDoCadastro): string {
  return `${grupoCodigo}:${ocorrenciaId}`;
}

function pessoaDe({ pessoa }: ItemDoCadastroDto): DocumentoDoCadastro['pessoa'] {
  if (!pessoa) return null;
  return { id: idDaPessoa(pessoa), rotulo: pessoa.rotulo };
}

function identificacaoDe(item: ItemDoCadastroDto) {
  const pessoa = pessoaDe(item);
  const exigencia = item.exigencia.nome;
  return {
    itemId: item.itemId ?? undefined,
    chave: item.itemId ?? `${item.exigencia.id}:${pessoa?.id ?? ''}`,
    exigencia,
    pessoa,
    titulo: pessoa ? `${exigencia}, ${pessoa.rotulo}` : exigencia,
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
