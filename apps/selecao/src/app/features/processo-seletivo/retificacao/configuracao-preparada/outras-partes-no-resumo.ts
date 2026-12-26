import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { BLOCOS } from './blocos-da-configuracao';
import { mesmoConteudo } from './mesmo-conteudo';
import { semCamposSomenteDeLeitura } from './sem-campos-somente-de-leitura';
import type { IdentificacaoComCamposNovos } from '../campos-novos-do-contrato';
import { chaveDoTipoDeAto } from './opcoes-do-resumo.service';
import { situacaoComDetalhes, type SituacaoNoArquivo } from './situacao-no-arquivo';

type Documento = DocumentoDaConfiguracao;

export const OUTRAS_PARTES = 'Outras partes da configuração';

/** Os blocos em que o resumo, a lista das datas ou a das bancas já mostra o que muda por dentro. */
const COM_LISTA_PROPRIA: readonly (keyof Documento)[] = [
  'cronograma',
  'etapas',
  'formularios',
  'documentosExigidos',
  'motivosDeDecisao',
  'ordemDeRemanejamento',
  'preenchimentoDasVagas',
];

/** O nome de cada parte que muda e não tem lista própria: nenhuma mudança fica sem uma linha. */
export function mudancasDasOutrasPartes(
  publicado: Documento,
  arquivo: Documento,
  nomes: ReadonlyMap<string, string> = new Map(),
): SituacaoNoArquivo[] {
  const [antes, depois] = [publicado, arquivo].map(semCamposSomenteDeLeitura);
  const mudam = blocosQueMudam(antes, depois);
  const detalhes = detalhesDaIdentificacao(antes.identificacao, depois.identificacao, nomes);
  const incluidas = mudam.filter(([campo]) => antes[campo] == null);
  const alteradas = mudam.filter(([campo]) => antes[campo] != null);
  return [
    partesNoResumo('Incluídas', incluidas, detalhes),
    partesNoResumo('Alteradas', alteradas, detalhes),
  ];
}

function partesNoResumo(situacao: string, mudam: typeof BLOCOS, detalhes: { texto: string }[]) {
  const partes = mudam.map(([campo, nome]) => ({
    nome,
    detalhes: campo === 'identificacao' ? detalhes : [],
  }));
  return situacaoComDetalhes(situacao, partes);
}

function detalhesDaIdentificacao(
  antes: IdentificacaoComCamposNovos | undefined,
  depois: IdentificacaoComCamposNovos | undefined,
  nomes: ReadonlyMap<string, string>,
) {
  const anterior = antes?.tipoDeAtoDeReferenciaDaAnalise;
  const atual = depois?.tipoDeAtoDeReferenciaDaAnalise;
  if (anterior === atual) return [];
  const nome = (codigo: string | null | undefined) => {
    if (!codigo) return 'não declarado';
    return nomes.get(chaveDoTipoDeAto(codigo)) ?? codigo;
  };
  const texto = `tipo de ato de referência da análise de ${nome(anterior)} para ${nome(atual)}`;
  return [{ texto }];
}

function blocosQueMudam(antes: Documento, depois: Documento): typeof BLOCOS {
  return BLOCOS.filter(
    ([campo]) =>
      !COM_LISTA_PROPRIA.includes(campo) &&
      depois[campo] != null &&
      !mesmoConteudo(antes[campo], depois[campo], campo),
  );
}
