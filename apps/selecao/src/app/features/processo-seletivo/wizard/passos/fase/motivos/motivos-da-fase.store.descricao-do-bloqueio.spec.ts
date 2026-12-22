import { signal } from '@angular/core';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { ROTA_DA_ESCOLHA_DO_PROCESSO, montarOStoreDosMotivos } from './motivos-da-fase.testing';

describe('aviso do bloqueio dos motivos da fase', () => {
  it('prioriza o aviso da página sobre a fase ainda não gravada', () => {
    const montagem = montarOStoreDosMotivos({ faseGravada: false }, [
      { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('aviso-da-pagina') },
    ]);
    montagem.processo.salvando.set(true);
    expect(montagem.store.idDoAviso()).toBe('aviso-da-pagina');
    montagem.processo.salvando.set(false);
    expect(montagem.store.idDoAviso()).toBe(montagem.store.idsDoBloqueio().aguardaOCronograma);
    montagem.controller.verify();
  });

  it('usa o aviso da gravação e o remove ao liberar', () => {
    const montagem = montarOStoreDosMotivos();
    montagem.store.gravando.set(true);
    expect(montagem.store.idDoAviso()).toBe(montagem.store.idsDoBloqueio().gravando);
    montagem.store.gravando.set(false);
    expect(montagem.store.idDoAviso()).toBeNull();
    montagem.controller.verify();
  });

  it('não inventa aviso quando falta permissão', () => {
    const montagem = montarOStoreDosMotivos({ permissoes: [] });
    expect(montagem.store.idDoAviso()).toBeNull();
    expect(montagem.store.modo()).toBe('bloqueado');
    montagem.controller.verify();
  });

  it('prioriza gravação e falha de releitura sobre fase não gravada', async () => {
    const montagem = montarOStoreDosMotivos({ faseGravada: false });
    const leitura = montagem.doProcesso.reler();
    montagem.controller
      .expectOne(ROTA_DA_ESCOLHA_DO_PROCESSO)
      .flush(null, { status: 500, statusText: 'Erro' });
    await leitura;
    expect(montagem.store.idDoAviso()).toBe(montagem.store.idsDoBloqueio().falhaDeLeitura);
    expect(montagem.store.modo()).toBe('bloqueado');
    montagem.store.gravando.set(true);
    expect(montagem.store.idDoAviso()).toBe(montagem.store.idsDoBloqueio().gravando);
    montagem.store.gravando.set(false);
    expect(montagem.store.idDoAviso()).toBe(montagem.store.idsDoBloqueio().falhaDeLeitura);
    montagem.controller.verify();
  });

  it('não indica aviso na edição liberada nem na consulta', () => {
    const montagem = montarOStoreDosMotivos({
      situacao: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      faseGravada: false,
    });
    expect(montagem.store.modo()).toBe('consulta');
    expect(montagem.store.idDoAviso()).toBeNull();
    montagem.controller.verify();
  });
});
