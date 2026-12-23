import { TestBed } from '@angular/core/testing';
import {
  AtorDoEventoDoHistoricoDaConcessaoCodigo,
  TipoDoEventoDoHistoricoDaConcessaoCodigo,
  type EventoDaTrilhaDto,
  type PedidoDeConcessaoDto,
} from '@uniplus/shared-data/autorizacao';
import { describe, expect, it } from 'vitest';
import { PedidoHistoricoComponent } from './pedido-historico.component';

const EVENTO: EventoDaTrilhaDto = {
  tipo: {
    codigo: TipoDoEventoDoHistoricoDaConcessaoCodigo.REVOGADA_NA_REVISAO,
    rotulo: 'Acesso revogado na revisão',
  },
  instante: '2026-11-10T13:00:00Z',
  autor: null,
  detalhe: null,
  ator: { codigo: AtorDoEventoDoHistoricoDaConcessaoCodigo.HUMANO, rotulo: 'Pessoa' },
};

function montarTrilha(trilha: readonly EventoDaTrilhaDto[]) {
  const fixture = TestBed.createComponent(PedidoHistoricoComponent);
  fixture.componentRef.setInput('pedido', { decisoes: [] } as unknown as PedidoDeConcessaoDto);
  fixture.componentRef.setInput('trilha', trilha);
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).querySelector(
    '[aria-labelledby="cfg-pedido-trilha"] cfg-trilha-de-acesso',
  );
}

describe('Histórico do pedido', () => {
  it('dá espaço interno ao aviso de trilha sem eventos', () => {
    const trilha = montarTrilha([]);
    expect(trilha?.textContent).toContain('Nenhum evento registrado.');
    expect(trilha?.closest('.panel-body')).toBeTruthy();
  });

  it('deixa a tabela da trilha encostada nas bordas do quadro', () => {
    const trilha = montarTrilha([EVENTO]);
    expect(trilha?.querySelector('table')).toBeTruthy();
    expect(trilha?.closest('.panel-body')).toBeNull();
  });
});
