import type {
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracaoRegraDeDeliberacao,
  FormaDeAtribuicaoAosAvaliadores,
} from '@uniplus/shared-data/selecao';
import { comCampo } from './secao-do-documento';

type Banca = DocumentoDaConfiguracaoBanca;
type Regra = DocumentoDaConfiguracaoRegraDeDeliberacao;

export function retirarComposicaoOposta(
  regra: Regra,
  campo: 'integrantes' | 'faixaDeIntegrantes',
): Regra {
  return campo === 'integrantes'
    ? comCampo(regra, 'faixaDeIntegrantes', undefined)
    : comCampo(regra, 'integrantes', undefined);
}

export function trocarParaFaixa(
  banca: Banca,
  faixa: NonNullable<Regra['faixaDeIntegrantes']>,
): Banca {
  const regra = comCampo(
    retirarComposicaoOposta(banca.regraDeDeliberacao ?? {}, 'faixaDeIntegrantes'),
    'faixaDeIntegrantes',
    faixa,
  );
  return comCampo(banca, 'regraDeDeliberacao', regra);
}

export function trocarParaExato(banca: Banca, integrantes: number): Banca {
  const regra = comCampo(
    retirarComposicaoOposta(banca.regraDeDeliberacao ?? {}, 'integrantes'),
    'integrantes',
    integrantes,
  );
  return comCampo(banca, 'regraDeDeliberacao', regra);
}

export function definirVicePresidente(banca: Banca, valor: boolean | undefined): Banca {
  const regra = comCampo(banca.regraDeDeliberacao ?? {}, 'temVicePresidente', valor);
  return comCampo(banca, 'regraDeDeliberacao', regra);
}

export function definirLimiteDeCadastrosPorAvaliador(
  banca: Banca,
  valor: number | undefined,
): { banca: Banca; motivo?: string } {
  if (valor !== undefined && (!Number.isSafeInteger(valor) || valor <= 0))
    return { banca, motivo: 'Informe um número inteiro maior que zero.' };
  return { banca: comCampo(banca, 'limiteDeCadastrosPorAvaliador', valor) };
}

export function definirFormaDeAtribuicaoAosAvaliadores(
  banca: Banca,
  valor: FormaDeAtribuicaoAosAvaliadores | undefined,
): Banca {
  return comCampo(banca, 'formaDeAtribuicaoAosAvaliadores', valor);
}

export function definirModalidadesDaConvocacao(
  banca: Banca,
  valores: readonly string[] | undefined,
): Banca {
  return comCampo(
    banca,
    'modalidadesDaConvocacao',
    valores === undefined ? undefined : [...new Set(valores)],
  );
}
