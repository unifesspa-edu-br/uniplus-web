import { enderecoHttps } from '@uniplus/shared-core/http';
import { FormaDaSessaoCodigo, type SessaoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { formatarPeriodoBr } from '@uniplus/shared-utils';

/** Onde a sessão acontece: o local, na presencial, ou a situação do link da sala. */
export type SalaDaSessao =
  | { readonly tipo: 'local'; readonly local: string }
  | { readonly tipo: 'link'; readonly endereco: string }
  | { readonly tipo: 'link-nao-informado' }
  | { readonly tipo: 'link-inseguro' };

export interface SessaoNaAgenda {
  readonly chave: string;
  readonly processo: string;
  readonly etapa: string;
  /** Instante ISO 8601 com fuso, que ordena a lista. */
  readonly inicio: string;
  readonly periodo: string;
  readonly forma: string;
  /** O processo não respondeu agora: o que se mostra é a consulta anterior. */
  readonly naoConfirmada?: boolean;
  readonly sala: SalaDaSessao;
}

export function sessaoNaAgenda(
  sessao: SessaoDaInscricaoDto,
  processo: string,
  chave: string,
): SessaoNaAgenda {
  return {
    chave,
    processo,
    etapa: sessao.nomeDaEtapa,
    inicio: sessao.inicio,
    periodo: formatarPeriodoBr(sessao.inicio, sessao.termino),
    forma: sessao.forma.rotulo,
    sala: salaDa(sessao),
  };
}

function salaDa({ forma, local, link }: SessaoDaInscricaoDto): SalaDaSessao {
  if (forma.codigo === FormaDaSessaoCodigo.PRESENCIAL) return { tipo: 'local', local: local ?? '' };
  if (!link) return { tipo: 'link-nao-informado' };
  const endereco = enderecoHttps(link);
  return endereco === null ? { tipo: 'link-inseguro' } : { tipo: 'link', endereco };
}
