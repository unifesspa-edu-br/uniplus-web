import { describe, expect, it } from 'vitest';

import { PRELIMINAR_DO_RECURSO, umRecursoDaEtapa } from '../../shared/etapa-do-cronograma.testing';
import { RECUSA_MOSTRADA_NOS_CAMPOS } from '../../shared/recusas/texto-da-recusa-no-resumo';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { AjudantesDeRecusasDasEtapas } from './cronograma-recusas-das-etapas.testing';

const MENSAGEM = 'A etapa publica resultado preliminar sem o definitivo do mesmo tipo de ato.';

/**
 * O prazo do recurso da etapa corre sempre da publicação do resultado preliminar: quem põe recurso
 * declara o preliminar, e a API recusa a etapa que não declara também o definitivo. A causa tem de
 * aparecer na etapa que a recebeu, e não em outra nem só no resumo do passo.
 */
describe('CronogramaPassoComponent: etapa com resultado preliminar sem o definitivo', () => {
  let tela: ContextoDoCronograma;
  let ajudantes: AjudantesDeRecusasDasEtapas;

  usarCronograma((contexto) => {
    tela = contexto;
    ajudantes = new AjudantesDeRecusasDasEtapas(contexto);
  });

  function duasEtapasComRecursoNaSegunda(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO', 'AVALIACAO']);
    const segunda = tela.cronograma.etapas.at(1);
    segunda.controls.produtos.setValue([PRELIMINAR_DO_RECURSO]);
    segunda.controls.recursos.setValue([umRecursoDaEtapa()]);
    tela.expansao.alternarFase(0);
    tela.expansao.abrirEtapas([0, 1]);
    tela.detectar();
  }

  const cabecalhoDaEtapa = (posicao: number) =>
    tela.nativo.querySelectorAll('sel-cabecalho-da-etapa')[posicao]?.textContent ?? '';

  it('mostra a causa na segunda etapa, e não na primeira, no cabeçalho nem no resumo', async () => {
    duasEtapasComRecursoNaSegunda();

    const resultado = await ajudantes.recusarEtapas([
      {
        field: 'etapas[1].produtos',
        code: 'uniplus.selecao.processo_seletivo.etapa_com_preliminar_sem_definitivo',
        message: MENSAGEM,
      },
    ]);

    expect(ajudantes.bloco('cr-etapa-recusas-1')).toContain(MENSAGEM);
    expect(ajudantes.bloco('cr-etapa-recusas-0')).toBeNull();
    expect(cabecalhoDaEtapa(1)).not.toContain(MENSAGEM);
    expect(resultado.messages).toEqual([RECUSA_MOSTRADA_NOS_CAMPOS]);
  });
});
