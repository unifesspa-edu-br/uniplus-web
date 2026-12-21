export interface IdentificacaoDaPessoa {
  readonly nome: string | null;
  readonly cpf: string | null;
  readonly aviso: string | null;
}

export const NOME_NAO_INFORMADO = 'Nome não informado';
export const SEM_PERMISSAO_NOME_E_CPF = 'Sem permissão para ver o nome e o CPF';
export const NOME_E_CPF_NAO_INFORMADOS = 'Nome e CPF não informados';

export function valorInformado(valor: string | null | undefined): string | null {
  return valor?.trim() ? valor : null;
}

function identificacaoInformada(
  nome: string | null | undefined,
  cpf: string | null | undefined,
): IdentificacaoDaPessoa | null {
  const nomePresente = valorInformado(nome);
  const cpfPresente = valorInformado(cpf);
  if (!nomePresente && !cpfPresente) return null;
  return { nome: nomePresente ?? NOME_NAO_INFORMADO, cpf: cpfPresente, aviso: null };
}

export function identificacaoDaPessoa(
  nome: string | null | undefined,
  cpfMascarado: string | null | undefined,
): IdentificacaoDaPessoa {
  return (
    identificacaoInformada(nome, cpfMascarado) ?? {
      nome: null,
      cpf: null,
      aviso: SEM_PERMISSAO_NOME_E_CPF,
    }
  );
}

export function identificacaoNaLista(
  nome: string | null | undefined,
  cpfMascarado: string | null | undefined,
): IdentificacaoDaPessoa {
  return (
    identificacaoInformada(nome, cpfMascarado) ?? {
      nome: null,
      cpf: null,
      aviso: NOME_E_CPF_NAO_INFORMADOS,
    }
  );
}
