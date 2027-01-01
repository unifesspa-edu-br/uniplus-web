import type { CadastroAbertoDto, ItemDoCadastroDto } from '@uniplus/shared-data/selecao';
import { formatCpfProgressive } from '@uniplus/shared-utils';

import type { CpfDoDono } from '../../comum-das-bancas/documento-a-decidir';
import { NOME_NAO_DISPONIVEL } from '../linha-do-cadastro';

type PessoaDoItem = NonNullable<ItemDoCadastroDto['pessoa']>;
type PessoaCandidata = Pick<CadastroAbertoDto, 'cpf' | 'nome' | 'nomeCivil' | 'nomeSocial'>;

/** O que o cadastro ou o reexame informam de um documento para identificá-lo. */
interface DocumentoEmIdentificacao {
  readonly itemId?: string | null;
  readonly exigencia: Pick<ItemDoCadastroDto['exigencia'], 'id' | 'nome'>;
  readonly pessoa?: Pick<PessoaDoItem, 'grupoCodigo' | 'ocorrenciaId' | 'rotulo'> | null;
}

/** A referência da pessoa só é única dentro do grupo do formulário. */
export function idDaPessoa(pessoa: Pick<PessoaDoItem, 'grupoCodigo' | 'ocorrenciaId'>): string {
  return `${pessoa.grupoCodigo}:${pessoa.ocorrenciaId}`;
}

/** Sem pessoa, ou no grupo familiar com o CPF e um dos nomes do cadastro. */
export function ehDaCandidata(
  pessoa: Pick<PessoaDoItem, 'nome' | 'cpf'> | null | undefined,
  { cpf, nome, nomeCivil, nomeSocial }: PessoaCandidata,
): boolean {
  if (!pessoa) return true;
  return (
    !!cpf &&
    !!pessoa.nome &&
    pessoa.cpf === cpf &&
    [nome, nomeCivil, nomeSocial].includes(pessoa.nome)
  );
}

export function cpfDoDono(
  { pessoa }: { readonly pessoa?: Pick<PessoaDoItem, 'cpf' | 'rotulo' | 'nome'> | null },
  cadastro: PessoaCandidata,
): CpfDoDono | null {
  const cpf = pessoa ? pessoa.cpf : cadastro.cpf;
  if (!cpf) return null;
  const nome = ehDaCandidata(pessoa, cadastro) ? nomeParaConferir(cadastro) : pessoa?.nome;
  const semNome = `${pessoa?.rotulo ?? 'pessoa candidata'}, ${NOME_NAO_DISPONIVEL}`;
  return { nome: nome ?? semNome, cpf: formatCpfProgressive(cpf) };
}

/** O documento pode trazer o nome civil: com nome social, os dois aparecem. */
function nomeParaConferir({
  nome,
  nomeSocial,
  nomeCivil,
}: Pick<CadastroAbertoDto, 'nome' | 'nomeSocial' | 'nomeCivil'>) {
  return nomeSocial && nomeCivil ? `${nomeSocial} (nome civil: ${nomeCivil})` : nome;
}

function pessoaDe({ pessoa }: Pick<DocumentoEmIdentificacao, 'pessoa'>): {
  readonly id: string;
  readonly rotulo: string;
} | null {
  if (!pessoa) return null;
  return { id: idDaPessoa(pessoa), rotulo: pessoa.rotulo };
}

export function identificacaoDe(item: DocumentoEmIdentificacao) {
  const pessoa = pessoaDe(item);
  const exigencia = item.exigencia.nome;
  const chaveSemItem = `${item.exigencia.id}:${pessoa?.id ?? ''}`;
  return {
    itemId: item.itemId ?? undefined,
    chave: item.itemId ?? chaveSemItem,
    chaveSemItem,
    exigencia,
    pessoa,
    titulo: pessoa ? `${exigencia}, ${pessoa.rotulo}` : exigencia,
  };
}
