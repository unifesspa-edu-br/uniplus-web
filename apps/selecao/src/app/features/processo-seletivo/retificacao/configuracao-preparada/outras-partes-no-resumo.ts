import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { BLOCOS } from './blocos-da-configuracao';
import { mesmoConteudo } from './mesmo-conteudo';
import { semCamposSomenteDeLeitura } from './sem-campos-somente-de-leitura';
import { situacao, type SituacaoNoArquivo } from './situacao-no-arquivo';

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
): SituacaoNoArquivo[] {
  const [antes, depois] = [publicado, arquivo].map(semCamposSomenteDeLeitura);
  const mudam = blocosQueMudam(antes, depois);
  const nomes = (blocos: typeof BLOCOS) => blocos.map(([, nome]) => nome);
  return [
    situacao('Incluídas', nomes(mudam.filter(([campo]) => antes[campo] == null))),
    situacao('Alteradas', nomes(mudam.filter(([campo]) => antes[campo] != null))),
  ];
}

function blocosQueMudam(antes: Documento, depois: Documento): typeof BLOCOS {
  return BLOCOS.filter(
    ([campo]) =>
      !COM_LISTA_PROPRIA.includes(campo) &&
      depois[campo] != null &&
      !mesmoConteudo(antes[campo], depois[campo], campo),
  );
}
