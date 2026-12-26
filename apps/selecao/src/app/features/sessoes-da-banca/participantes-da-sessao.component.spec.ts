import { TestBed } from '@angular/core/testing';
import type { PresencaNaSessaoDto, SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { linhaDaSessao } from './linha-da-sessao';
import { MarcacaoDePessoas } from './marcacao-de-pessoas';
import { ParticipantesDaSessaoComponent } from './participantes-da-sessao.component';
import { sessaoPorVideo } from './sessoes-da-banca.testing';

function mostrar(sessao: SessaoAgendadaDto): string {
  TestBed.configureTestingModule({ providers: [{ provide: MarcacaoDePessoas, useValue: {} }] });
  const fixture = TestBed.createComponent(ParticipantesDaSessaoComponent);
  fixture.componentRef.setInput('linha', linhaDaSessao(sessao, []));
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
}

function comPresenca(presenca: PresencaNaSessaoDto): SessaoAgendadaDto {
  const sessao = sessaoPorVideo();
  return { ...sessao, participantes: [{ ...sessao.participantes[0], presenca }] };
}

describe('presença dos participantes da sessão', () => {
  it.each(['Presente', 'Falta'])('mostra %s e a data do registro', (rotulo) => {
    const presenca: PresencaNaSessaoDto = {
      situacao: {
        codigo: rotulo.toUpperCase() as PresencaNaSessaoDto['situacao']['codigo'],
        rotulo,
      },
      registradaEm: '2027-02-04T12:15:00Z',
      corrigida: false,
    };

    const texto = mostrar(comPresenca(presenca));

    expect(texto).toContain(rotulo);
    expect(texto).toContain('Registrado em 04/02/2027, 09:15');
    expect(texto).not.toContain('Corrigido');
    expect(texto).not.toContain('Motivo:');
  });

  it('mostra o motivo e a correção quando informados', () => {
    const presenca: PresencaNaSessaoDto = {
      situacao: { codigo: 'FALTA' as PresencaNaSessaoDto['situacao']['codigo'], rotulo: 'Falta' },
      motivo: { id: 'm1', descricao: 'Não compareceu' },
      registradaEm: '2027-02-04T12:15:00Z',
      corrigida: true,
    };

    const texto = mostrar(comPresenca(presenca));

    expect(texto).toContain('Motivo: Não compareceu');
    expect(texto).toContain('Corrigido');
  });

  it('mostra ausência de registro quando a sessão informa a ação, mesmo indisponível', () => {
    const texto = mostrar(sessaoPorVideo({ registrarPresenca: { permitida: false } }));

    expect(texto).toContain('Sem registro');
  });

  it('não mostra presença quando não há registro nem ação na sessão', () => {
    const texto = mostrar(sessaoPorVideo());

    expect(texto).not.toMatch(/Presente|Falta|Sem registro|Registrado em|Corrigido|Motivo:/);
  });
});
