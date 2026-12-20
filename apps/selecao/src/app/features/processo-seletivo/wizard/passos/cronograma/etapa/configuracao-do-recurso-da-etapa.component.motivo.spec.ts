import { describe, expect, it } from 'vitest';
import {
  acrescentarAvisoDaEdicao,
  verificarMotivoNosParametros,
} from '../../../shared/configuracao-do-recurso/parametros-do-recurso.testing';
import {
  comRegraDeRecurso,
  type ContextoDoCronograma,
  usarCronograma,
} from '../cronograma-passo.testing';
import { ID_AVALIACAO } from '../cronograma.testing';

describe('Motivo da configuração do recurso da etapa', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function abrir(): void {
    comRegraDeRecurso(tela);
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    tela.expansao.alternarBloco(0, 'recursos');
    tela.edicao.acrescentarRecursoNaEtapa(tela.cronograma.etapas.at(0));
    acrescentarAvisoDaEdicao(tela.nativo);
    tela.detectar();
  }

  it('descreve os controles durante a gravação e libera ao terminar', () => {
    abrir();
    tela.motivoAtual.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    verificarMotivoNosParametros(tela.nativo, true);
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
    tela.motivoAtual.set(null);
    tela.store.salvando.set(false);
    tela.detectar();
    verificarMotivoNosParametros(tela.nativo, false);
    expect(
      tela.nativo.querySelector('sel-parametros-do-recurso [aria-describedby~="motivo-da-edicao"]'),
    ).toBeNull();
  });
});
