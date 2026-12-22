import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { Inclusoes } from './partes-incorporadas';

type Documento = DocumentoDaConfiguracao;
type Referencias = Readonly<Record<string, ReadonlySet<string>>>;

function chavesDisponiveis(documento: Documento): Referencias {
  const exigencias = new Set(
    (documento.documentosExigidos?.exigencias ?? []).map((item) => item.chave),
  );
  return {
    faseChave: new Set((documento.cronograma?.fases ?? []).map((item) => item.chave)),
    etapaChave: new Set((documento.etapas ?? []).map((item) => item.chave)),
    formularioCodigo: new Set((documento.formularios ?? []).map((item) => item.codigo)),
    exigenciaChave: exigencias,
    exigenciaDeEnvioChave: exigencias,
  };
}

function referenciasAusentes(valor: unknown, referencias: Referencias): number {
  if (Array.isArray(valor))
    return valor.reduce((total, item) => total + referenciasAusentes(item, referencias), 0);
  if (valor === null || typeof valor !== 'object') return 0;
  return Object.entries(valor).reduce((total, [nome, filho]) => {
    // A exigência que pede o próprio envio pode declarar o campo vazio.
    if (nome === 'exigenciaDeEnvioChave' && filho === null) return total;
    const disponiveis = referencias[nome];
    if (disponiveis) return total + Number(typeof filho !== 'string' || !disponiveis.has(filho));
    return total + referenciasAusentes(filho, referencias);
  }, 0);
}

function referenciasDaEtapa(
  etapa: Inclusoes['etapas'][number],
  referencias: Referencias,
  aceita: Documento,
): number {
  const itens = new Set((etapa.itensDeAvaliacao ?? []).map((item) => item.chave));
  return referenciasAusentes(etapa, {
    ...referencias,
    itemDeAvaliacaoChave: itens,
    publicacaoDeReferenciaAtoCodigo: atosPreliminaresDaFase(etapa.faseChave, aceita),
  });
}

function atosPreliminaresDaFase(chave: string | undefined, aceita: Documento): Set<string> {
  const fase = aceita.cronograma?.fases?.find((item) => item.chave === chave);
  return new Set(
    (fase?.publicacoesPrevistas ?? [])
      .filter((item) => item.papel === 'PRELIMINAR')
      .map((item) => item.atoCodigo),
  );
}

function referenciasDoFormulario(
  formulario: Inclusoes['formularios'][number],
  referencias: Referencias,
): number {
  const paginas = new Set((formulario.paginas ?? []).map((pagina) => pagina.codigo));
  return referenciasAusentes(formulario, { ...referencias, paginaCodigo: paginas });
}

function referenciasDosAtos(fase: Inclusoes['fases'][number]): number {
  const ato = fase.regraRecurso?.publicacaoDeReferenciaAtoCodigo;
  const publicacoes = fase.publicacoesPrevistas ?? [];
  const resultado = fase.regraDeHomologacao?.resultadoAtoCodigo;
  return (
    Number(
      !!ato && !publicacoes.some((item) => item.atoCodigo === ato && item.papel === 'PRELIMINAR'),
    ) + Number(!!resultado && !publicacoes.some((item) => item.atoCodigo === resultado))
  );
}

export function referenciasNaoResolvidas(inclusoes: Inclusoes, aceita: Documento): number {
  const referencias = chavesDisponiveis(aceita);
  const partes = [inclusoes.fases, inclusoes.exigencias, inclusoes.regras, inclusoes.motivos];
  return (
    referenciasAusentes(partes, referencias) +
    referenciasDosFormularios(inclusoes, referencias) +
    inclusoes.etapas.reduce(
      (total, etapa) => total + referenciasDaEtapa(etapa, referencias, aceita),
      0,
    ) +
    inclusoes.fases.reduce((total, fase) => total + referenciasDosAtos(fase), 0)
  );
}

function referenciasDosFormularios(inclusoes: Inclusoes, referencias: Referencias): number {
  return inclusoes.formularios.reduce(
    (total, formulario) => total + referenciasDoFormulario(formulario, referencias),
    0,
  );
}
