import type {
  ExigenciaDeDocumento,
  ExigenciasDoRascunho,
  RegraDeComprovacao,
} from '../../processo-seletivo.models';

/**
 * Percorre a estrutura de regras aplicando uma transformação a cada regra de documento; regra de documento que a transformação
 * descarta sai, e grupo que fica sem item nenhum sai junto, em cascata.
 *
 * O colapso em cascata é o mesmo que a regra principal faz no servidor ao remover uma fase: grupo sem
 * alternativa não exige nada, e mandá-lo vazio faria o `PUT` recusar a estrutura de regras inteira.
 */
export function transformar(
  regras: readonly RegraDeComprovacao[],
  transformacao: (documento: ExigenciaDeDocumento) => ExigenciaDeDocumento | null,
): readonly RegraDeComprovacao[] {
  return regras.flatMap((regra) => transformarExigencia(regra, transformacao) ?? []);
}

function transformarExigencia(
  regra: RegraDeComprovacao,
  transformacao: (documento: ExigenciaDeDocumento) => ExigenciaDeDocumento | null,
): RegraDeComprovacao | null {
  if (regra.forma === 'DOCUMENTO') {
    if (regra.documento === null) return null;
    const documento = transformacao(regra.documento);
    if (documento === null) return null;
    return { ...regra, documento };
  }
  const itensDoGrupo = transformar(regra.itens ?? [], transformacao);
  if (itensDoGrupo.length === 0) return null;
  const quantidadeMinima = coubeNoGrupo(regra.quantidadeMinima, itensDoGrupo.length);
  return { ...regra, itens: itensDoGrupo, quantidadeMinima };
}

/**
 * A quantidade mínima que ainda cabe no grupo após remover alternativas.
 *
 * Um grupo que pedia duas alternativas e ficou com uma só continuaria pedindo duas: o agregado
 * recusa, e a recusa chega depois de as etapas, o cronograma e o formulário já terem sido
 * gravados — falando de um campo que esta tela não mostra. Reduzir preserva a intenção
 * possível: continuar pedindo o máximo que o grupo ainda oferece.
 */
function coubeNoGrupo(quantidadeMinima: number | null, itens: number): number | null {
  if (quantidadeMinima === null) return null;
  return Math.min(quantidadeMinima, itens);
}

/** Como o campo do envio pode nomear cada exigência: pela chave ou pelo identificador da regra. */
function nomesNoCampoDoEnvio(regras: readonly RegraDeComprovacao[]): string[] {
  return regras.flatMap((regra) => {
    if (regra.forma !== 'DOCUMENTO') return nomesNoCampoDoEnvio(regra.itens ?? []);
    if (regra.documento === null) return [];
    const { chave } = regra.documento;
    return chave === null
      ? [regra.identificadorNoRascunho]
      : [regra.identificadorNoRascunho, chave];
  });
}

/**
 * As regras sem o vínculo com as exigências que foram removidas delas. Só o vínculo que apontava
 * para uma removida sai; o que já estava quebrado fica, para o servidor apontar.
 */
export function semVinculoComAsRemovidas(
  antes: readonly RegraDeComprovacao[],
  depois: readonly RegraDeComprovacao[],
): readonly RegraDeComprovacao[] {
  const ficaram = new Set(nomesNoCampoDoEnvio(depois));
  const removidas = new Set(nomesNoCampoDoEnvio(antes).filter((nome) => !ficaram.has(nome)));
  return transformar(depois, (documento) => {
    const indicada = documento.exigenciaDeEnvioChave;
    if (indicada === null || !removidas.has(indicada)) return documento;
    return { ...documento, exigenciaDeEnvioChave: null };
  });
}

export function semAFase(
  exigencias: ExigenciasDoRascunho,
  faseCodigo: string,
): ExigenciasDoRascunho {
  const restantes = transformar(exigencias.regrasDeComprovacao, (documento) =>
    documento.faseCodigo === faseCodigo ? null : documento,
  );
  const regrasDeComprovacao = semVinculoComAsRemovidas(exigencias.regrasDeComprovacao, restantes);
  const tiposSemGrupo = tiposDeDocumentoSemGrupo(regrasDeComprovacao);
  return {
    regrasDeComprovacao,
    emTodasAsFases: exigencias.emTodasAsFases.filter((tipo) => tiposSemGrupo.has(tipo)),
  };
}

/** O alcance de todas as fases depende de uma exigência de regra principal que sirva de modelo. */
function tiposDeDocumentoSemGrupo(
  regrasDeComprovacao: readonly RegraDeComprovacao[],
): ReadonlySet<string> {
  return new Set(
    regrasDeComprovacao.flatMap((regra) =>
      regra.forma === 'DOCUMENTO' && regra.documento !== null
        ? [regra.documento.tipoDocumentoId]
        : [],
    ),
  );
}

/**
 * As exigências sem a etapa removida: quem a apontava como ponto de coleta volta a ser da
 * fase inteira, em vez de reenviar o identificador de uma etapa que não existe mais.
 */
export function semAEtapa(
  exigencias: ExigenciasDoRascunho,
  etapaChave: string,
): ExigenciasDoRascunho {
  return {
    ...exigencias,
    regrasDeComprovacao: transformar(exigencias.regrasDeComprovacao, (documento) =>
      documento.etapaChave === etapaChave ? { ...documento, etapaChave: null } : documento,
    ),
  };
}
