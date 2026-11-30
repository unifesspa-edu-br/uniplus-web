import { describe, expect, it } from 'vitest';

import { PRELIMINAR_DO_RECURSO, umRecursoDaEtapa } from '../../shared/etapa-do-cronograma.testing';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import {
  AjudantesDeRecusasDasEtapas,
  recusaDaEtapa,
} from './cronograma-recusas-das-etapas.testing';

const CODIGO = 'uniplus.selecao.configuracao_do_recurso_da_etapa.quem_pode_recorrer_nao_declarado';
const PREFIXO = 'cr-rec-0-0-quem-pode-recorrer';

function descricaoDoGrupo(grupo: Element | null) {
  const mensagem = grupo?.querySelector('ui-recusa-do-campo');
  return {
    invalido: grupo?.getAttribute('aria-invalid'),
    descricao: grupo?.getAttribute('aria-describedby'),
    texto: mensagem?.querySelector('span')?.textContent,
    link: mensagem?.querySelector('a')?.getAttribute('href'),
  };
}

describe('recusa de quem pode recorrer na etapa', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function prepararEtapa(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.cronograma.etapas.at(0).controls.produtos.setValue([PRELIMINAR_DO_RECURSO]);
    tela.cronograma.etapas
      .at(0)
      .controls.recursos.setValue([umRecursoDaEtapa({ quemPodeRecorrer: '' })]);
    tela.expansao.alternarFase(0);
    tela.detectar();
  }

  it('mostra a recusa da API junto ao grupo vazio', async () => {
    prepararEtapa();
    await new AjudantesDeRecusasDasEtapas(tela).recusarEtapas([
      recusaDaEtapa(
        'etapas[0].recursos[0].quemPodeRecorrer',
        'Escolha quem pode recorrer.',
        CODIGO,
      ),
    ]);
    expect(descricaoDoGrupo(tela.nativo.querySelector(`#${PREFIXO}-grupo`))).toEqual({
      invalido: 'true',
      descricao: `${PREFIXO}-recusa-${CODIGO}`,
      texto: 'Escolha quem pode recorrer.',
      link: `https://erros.exemplo.unifesspa.edu.br/erros/${CODIGO}`,
    });
  });
});
