import {
  ofertasEmOrdem,
  type InscricaoDoProcessoDto,
  type OfertaExibida,
} from '@uniplus/shared-data/selecao';

/** Uma linha pronta para a tabela: cada campo é o que a API devolveu, ou `null` quando ela o omitiu. */
export interface LinhaDaInscricao {
  readonly id: string;
  readonly numero: string | null;
  readonly nome: string | null;
  readonly cpf: string | null;
  /** `null` quando a API omitiu as ofertas da linha. */
  readonly ofertas: readonly OfertaExibida[] | null;
  readonly situacao: NonNullable<InscricaoDoProcessoDto['situacao']> | null;
  readonly enviadaEm: string | null;
  readonly nomeDoLink: string;
}

/**
 * O nome do link: o número da inscrição. Sem ele, a posição na página distingue as linhas (WCAG
 * 2.4.4), junto do que a linha mostra (nome, curso).
 */
function nomeDoLink(linha: Omit<LinhaDaInscricao, 'nomeDoLink'>, posicao: number): string {
  if (linha.numero !== null) return `Abrir inscrição ${linha.numero}`;
  const naPagina = `${posicao}ª da página`;
  const visiveis = [linha.nome, linha.ofertas?.[0]?.nome ?? null].filter((v) => v !== null);
  if (visiveis.length > 0) return `Abrir inscrição ${naPagina}, ${visiveis.join(', ')}`;
  return `Abrir inscrição ${naPagina}`;
}

export function linhaDaInscricao(
  inscricao: InscricaoDoProcessoDto,
  indice: number,
): LinhaDaInscricao {
  const campos = {
    id: inscricao.id,
    numero: inscricao.numeroInscricao ?? null,
    nome: inscricao.nome?.valor ?? null,
    cpf: inscricao.cpf?.valor ?? null,
    ofertas: inscricao.ofertas?.length ? ofertasEmOrdem(inscricao.ofertas) : null,
    situacao: inscricao.situacao ?? null,
    enviadaEm: inscricao.enviadaEm ?? null,
  };
  return { ...campos, nomeDoLink: nomeDoLink(campos, indice + 1) };
}

export function colunasDaInscricao(linhas: readonly LinhaDaInscricao[]) {
  const traz = (campo: keyof LinhaDaInscricao): boolean =>
    linhas.some((linha) => linha[campo] !== null);
  return {
    numero: traz('numero'),
    nome: traz('nome'),
    cpf: traz('cpf'),
    ofertas: traz('ofertas'),
    situacao: traz('situacao'),
    envio: traz('enviadaEm'),
  };
}
