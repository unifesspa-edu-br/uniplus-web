import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  camposDoItem,
  comDoisItens,
  nomeDoCaminho,
  type CampoDoContrato,
} from './documento-de-exemplo.testing';
import { LISTAS_COM_ORDEM, temOrdem } from './listas-com-ordem';
import { daConfiguracao, montarOsResumos, publicados, temOCampo } from './todos-os-resumos.testing';

const PELO_CODIGO = 'a API ordena os itens pelo código ou pelo conteúdo ao publicar';
const CONDICOES = 'a condição vale quando uma alternativa vale, em qualquer ordem';
const CAMPO_ORDEM = 'a posição na tela vem do campo de ordem de cada item';

/** As listas do contrato em que a posição do item não tem efeito, com o motivo. */
const SEM_ORDEM: Readonly<Record<string, string>> = {
  'atendimento.condicoes': PELO_CODIGO,
  'atendimento.recursos': PELO_CODIGO,
  'atendimento.tiposDeficiencia': PELO_CODIGO,
  cadastroDeReserva: 'a API ordena os itens pelo número da chamada',
  'classificacao.regrasEliminacao': PELO_CODIGO,
  'coleta.calculosDosDados': PELO_CODIGO,
  'coleta.calculosDosDados.regras.quando': CONDICOES,
  'coleta.opcoesDosDados': PELO_CODIGO,
  'cronograma.fases.bancasRequeridas.categoriasDocumentoCodigos': PELO_CODIGO,
  'cronograma.fases.bancasRequeridas.itensDeConferencia.condicoes': CONDICOES,
  'cronograma.fases.bancasRequeridas.modalidadesDaConvocacao': PELO_CODIGO,
  'cronograma.fases.publicacoesPrevistas': PELO_CODIGO,
  'cronograma.fases.regraDeHomologacao.alternativas.condicoes.enquadramento': CONDICOES,
  'cronograma.fases.regraRecurso.procedimentosDeRecurso': PELO_CODIGO,
  'cronograma.fases.tiposDeDecisao': PELO_CODIGO,
  distribuicaoVagas: PELO_CODIGO,
  'distribuicaoVagas.ajusteDoQuadro.modalidadeCodigos': PELO_CODIGO,
  'distribuicaoVagas.modalidades': PELO_CODIGO,
  'divulgacao.camposPublicos': PELO_CODIGO,
  'documentosExigidos.exigencias': PELO_CODIGO,
  'documentosExigidos.exigencias.basesLegais': PELO_CODIGO,
  'documentosExigidos.exigencias.condicoes': CONDICOES,
  'documentosExigidos.exigencias.dadosComprovados': PELO_CODIGO,
  'documentosExigidos.exigencias.formatosPermitidos.lista': PELO_CODIGO,
  'documentosExigidos.regrasDeComprovacao.basesLegais': PELO_CODIGO,
  'documentosExigidos.regrasDeComprovacao.itens.basesLegais': PELO_CODIGO,
  'documentosExigidos.regrasDeComprovacao.itens.ocorrenciasEsperadas': PELO_CODIGO,
  'documentosExigidos.regrasDeComprovacao.ocorrenciasEsperadas': PELO_CODIGO,
  'etapas.bancas.categoriasDocumentoCodigos': PELO_CODIGO,
  'etapas.bancas.itensDeConferencia.condicoes': CONDICOES,
  'etapas.bancas.modalidadesDaConvocacao': PELO_CODIGO,
  'etapas.condicaoDoPublico': CONDICOES,
  'etapas.publicacoesPrevistas': PELO_CODIGO,
  'etapas.recursos': PELO_CODIGO,
  'etapas.recursos.procedimentosDeRecurso': PELO_CODIGO,
  'etapas.tiposDeDecisao': PELO_CODIGO,
  'formularios.grupos': CAMPO_ORDEM,
  'formularios.grupos.exibicao': CONDICOES,
  'formularios.grupos.obrigatoriedade.quando': CONDICOES,
  'formularios.grupos.subitens': CAMPO_ORDEM,
  'formularios.grupos.subitens.exibicao': CONDICOES,
  'formularios.grupos.subitens.impedimento.quando': CONDICOES,
  'formularios.grupos.subitens.obrigatoriedade.quando': CONDICOES,
  'formularios.grupos.subitens.restricoes': PELO_CODIGO,
  'formularios.grupos.subitens.restricoes.codigosDosDados': PELO_CODIGO,
  'formularios.grupos.subitens.restricoes.entradas': PELO_CODIGO,
  'formularios.grupos.subitens.restricoes.entradas.quando': CONDICOES,
  'formularios.grupos.subitens.restricoes.entradas.valores': PELO_CODIGO,
  'formularios.itens': CAMPO_ORDEM,
  'formularios.itens.exibicao': CONDICOES,
  'formularios.itens.impedimento.quando': CONDICOES,
  'formularios.itens.obrigatoriedade.quando': CONDICOES,
  'formularios.itens.restricoes': PELO_CODIGO,
  'formularios.itens.restricoes.codigosDosDados': PELO_CODIGO,
  'formularios.itens.restricoes.entradas': PELO_CODIGO,
  'formularios.itens.restricoes.entradas.quando': CONDICOES,
  'formularios.itens.restricoes.entradas.valores': PELO_CODIGO,
  'formularios.paginas.exibicao': CONDICOES,
  'formularios.termos.exibicao': CONDICOES,
  'formularios.termos.obrigatoriedade.quando': CONDICOES,
  'importacao.relatorios': 'a importação procura o dado em qualquer relatório declarado',
  motivosDeDecisao: PELO_CODIGO,
  'preenchimentoDasVagas.quadroDeRemanejamento': 'cada linha é lida pelo código da modalidade',
  'taxaDeInscricao.fundamentos': PELO_CODIGO,
};

/** A posição só conta entre itens que têm o resto em comum: aqui eles diferem só neste campo. */
const DIFEREM_SO_EM: Readonly<Record<string, string>> = {
  'cronograma.fases.bancasRequeridas': 'chave',
  'etapas.bancas': 'chave',
  'ordemDeRemanejamento.destinos': 'modalidadeDestinoCodigo',
};

/** Os parâmetros variam com a regra e o contrato não lista os campos deles; a lista tem teste próprio. */
const NOS_PARAMETROS = 'classificacao.criteriosDeDesempate.parametros.areas';

const listas = daConfiguracao.filter(({ outroValor }) => Array.isArray(outroValor));
const comOrdem = listas.filter((lista) => temOrdem(nomeDoCaminho(lista)));
const semOrdem = listas.filter((lista) => !temOrdem(nomeDoCaminho(lista)));
/** Onde o contrato dá a cada item uma chave ou um código próprio, dois itens nunca coincidem nele. */
const semIdentificador = (lista: CampoDoContrato) =>
  !camposDoItem(daConfiguracao, lista).some(
    ({ caminho }) =>
      caminho.length === lista.caminho.length + 2 &&
      ['chave', 'codigo'].includes(String(caminho.at(-1))),
  );
const porCaminho = (lista: CampoDoContrato) => [lista.caminho.join('.'), lista] as const;

describe('Troca de ordem nas listas do contrato', () => {
  let textoDaTela: ReturnType<typeof montarOsResumos>;

  beforeEach(() => {
    textoDaTela = montarOsResumos();
  });

  function diferencasEntreOsItens(lista: CampoDoContrato) {
    const soEm = DIFEREM_SO_EM[nomeDoCaminho(lista)];
    return camposDoItem(daConfiguracao, lista).filter(
      ({ caminho }) =>
        !soEm || (caminho.length === lista.caminho.length + 2 && caminho.at(-1) === soEm),
    );
  }

  function textos(lista: CampoDoContrato, diferentes = diferencasEntreOsItens(lista)) {
    const publicado = publicados.find(temOCampo(lista)) as DocumentoDaConfiguracao;
    const [antes, trocado] = comDoisItens(publicado, lista, diferentes);
    expect(trocado).not.toEqual(antes);
    return { semTroca: textoDaTela(antes, antes), comTroca: textoDaTela(antes, trocado) };
  }

  it('classifica cada lista do contrato uma vez, com ou sem efeito da posição', () => {
    const nomes = [...new Set(listas.map(nomeDoCaminho))].sort();
    const classificadas = [...LISTAS_COM_ORDEM, ...Object.keys(SEM_ORDEM)];
    expect(classificadas.filter((nome) => nome !== NOS_PARAMETROS).sort()).toEqual(nomes);
  });

  it.each(comOrdem.map(porCaminho))('mostra a troca de dois itens em %s', (_, lista) => {
    const { semTroca, comTroca } = textos(lista);
    expect(comTroca).not.toBe(semTroca);
  });

  it.each(comOrdem.filter(semIdentificador).map(porCaminho))(
    'mostra a troca em %s mesmo que os itens difiram em um só campo',
    (_, lista) => {
      const semLinha = diferencasEntreOsItens(lista).filter((campo) => {
        const { semTroca, comTroca } = textos(lista, [campo]);
        return comTroca === semTroca;
      });
      expect(semLinha.map(nomeDoCaminho)).toEqual([]);
    },
  );

  it.each(semOrdem.map(porCaminho))('não anuncia a troca de dois itens em %s', (_, lista) => {
    const { semTroca, comTroca } = textos(lista);
    expect(comTroca).toBe(semTroca);
  });
});
