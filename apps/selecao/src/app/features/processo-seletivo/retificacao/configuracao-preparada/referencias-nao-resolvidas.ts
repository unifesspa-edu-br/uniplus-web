import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { Inclusoes } from './partes-incorporadas';

type Documento = DocumentoDaConfiguracao;
type Referencias = Readonly<Record<string, ReadonlySet<string>>>;

function chavesDisponiveis(documento: Documento): Referencias {
  return {
    faseChave: new Set((documento.cronograma?.fases ?? []).map((item) => item.chave)),
    etapaChave: new Set((documento.etapas ?? []).map((item) => item.chave)),
    formularioCodigo: new Set((documento.formularios ?? []).map((item) => item.codigo)),
    exigenciaChave: new Set(
      (documento.documentosExigidos?.exigencias ?? []).map((item) => item.chave),
    ),
  };
}

function referenciasAusentes(valor: unknown, referencias: Referencias): number {
  if (Array.isArray(valor))
    return valor.reduce((total, item) => total + referenciasAusentes(item, referencias), 0);
  if (valor === null || typeof valor !== 'object') return 0;
  return Object.entries(valor).reduce((total, [nome, filho]) => {
    const disponiveis = referencias[nome];
    if (disponiveis && typeof filho === 'string') return total + Number(!disponiveis.has(filho));
    return total + referenciasAusentes(filho, referencias);
  }, 0);
}

function referenciasDaEtapa(etapa: Inclusoes['etapas'][number], referencias: Referencias): number {
  const itens = new Set((etapa.itensDeAvaliacao ?? []).map((item) => item.chave));
  return referenciasAusentes(etapa, { ...referencias, itemDeAvaliacaoChave: itens });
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
  const partes = [
    inclusoes.fases,
    inclusoes.formularios,
    inclusoes.exigencias,
    inclusoes.regras,
    inclusoes.motivos,
  ];
  return (
    referenciasAusentes(partes, referencias) +
    inclusoes.etapas.reduce((total, etapa) => total + referenciasDaEtapa(etapa, referencias), 0) +
    inclusoes.fases.reduce((total, fase) => total + referenciasDosAtos(fase), 0)
  );
}
