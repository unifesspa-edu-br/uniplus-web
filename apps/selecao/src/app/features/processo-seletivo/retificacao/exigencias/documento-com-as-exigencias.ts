import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoRegraDeComprovacao,
} from '@uniplus/shared-data/selecao';

import { comAlteracoes } from '../../wizard/documento/edicoes/partes-por-chave';
import {
  comLista,
  naSecao,
  type SecaoDoDocumento,
} from '../../wizard/documento/edicoes/secao-do-documento';
import type { AlteracoesDasExigencias, ExigenciasNoDocumento } from './alteracoes-das-exigencias';

type Regra = DocumentoDaConfiguracaoRegraDeComprovacao;
type Secao = SecaoDoDocumento<'documentosExigidos'>;

export function documentoComAsExigencias(
  documento: DocumentoDaConfiguracao,
  alteracoes: AlteracoesDasExigencias,
): DocumentoDaConfiguracao {
  return naSecao(documento, 'documentosExigidos', (secao) =>
    secaoComAsExigencias(secao, alteracoes),
  );
}

function secaoComAsExigencias(secao: Secao, alteracoes: AlteracoesDasExigencias): Secao {
  const { exigencias, regras } = conteudoDaSecao(secao, alteracoes);
  return comAlteracoes(
    secao,
    (atual) => comLista(atual, 'exigencias', exigencias),
    (atual) => comLista(atual, 'regrasDeComprovacao', regras),
  );
}

function conteudoDaSecao(secao: Secao, alteracoes: AlteracoesDasExigencias): ExigenciasNoDocumento {
  const base = secao.exigencias ?? [];
  const retiradas = new Set(alteracoes.retiradas);
  const existentes = new Set(base.map(({ chave }) => chave));
  const restauracoes = alteracoes.restauracoes.map((restauracao) =>
    aplicavel(restauracao, existentes),
  );
  const exigencias = [
    ...base.filter(({ chave }) => !retiradas.has(chave)),
    ...restauracoes.flatMap((item) => item.exigencias),
    ...alteracoes.novas.exigencias,
  ];
  const regras = regrasDaSecao(secao, alteracoes, restauracoes);
  return { exigencias, regras };
}

function regrasDaSecao(
  secao: Secao,
  alteracoes: AlteracoesDasExigencias,
  restauracoes: readonly ExigenciasNoDocumento[],
): readonly Regra[] {
  return [
    ...semAsRetiradas(secao.regrasDeComprovacao ?? [], new Set(alteracoes.retiradas)),
    ...restauracoes.flatMap((item) => item.regras),
    ...alteracoes.novas.regras,
  ];
}

function aplicavel(
  restauracao: ExigenciasNoDocumento,
  existentes: ReadonlySet<string>,
): ExigenciasNoDocumento {
  const ignoradas = new Set(
    restauracao.exigencias.filter(({ chave }) => existentes.has(chave)).map(({ chave }) => chave),
  );
  return {
    exigencias: restauracao.exigencias.filter(({ chave }) => !ignoradas.has(chave)),
    regras: semAsRetiradas(restauracao.regras, ignoradas),
  };
}

function semAsRetiradas(regras: readonly Regra[], retiradas: ReadonlySet<string>): Regra[] {
  return regras.flatMap((regra) => {
    if (regra.forma === 'DOCUMENTO' && regra.exigenciaChave && retiradas.has(regra.exigenciaChave))
      return [];
    if (!regra.itens?.length) return [regra];
    const itens = semAsRetiradas(regra.itens, retiradas);
    if (itens.length === 0) return [];
    return [comLista(regra, 'itens', itens)];
  });
}
