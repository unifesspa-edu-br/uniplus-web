import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { recusaComReferencia } from '../../shared/gravacao/recusa-do-servidor.testing';
import { AtendimentoPassoComponent } from './atendimento.component';
import {
  CONDICOES,
  PCD_ID,
  RECURSOS,
  ROTA_ATENDIMENTO,
  TIPOS_DEFICIENCIA,
  montarPassoDeAtendimento,
} from './atendimento.component.testing';

const causasDaRecusa = [
  { code: 'a', field: 'condicaoIds', message: 'Primeira causa.' },
  { code: 'duplicada', field: 'condicaoIds', message: 'Primeira causa.' },
  { code: 'b', field: 'condicaoIds', message: 'Outra causa.' },
  { code: 'c', field: 'recursoIds', message: 'Segunda causa.' },
  { code: 'd', message: 'Causa geral.' },
  { code: 'outro', message: 'Causa geral.' },
  { code: 'e', field: 'desconhecido', message: 'Campo desconhecido.' },
];
const causasPorStatus = [
  { code: 'x', field: 'condicaoIds', message: 'Causa do campo.' },
  { code: 'y', message: 'Causa geral.' },
];
const recusaPorStatus = [
  { status: 409, causas: false, mensagens: ['Título exclusivo.'], campo: undefined },
  { status: 422, causas: false, mensagens: ['Título exclusivo.'], campo: undefined },
  { status: 500, causas: false, mensagens: ['Título exclusivo.'], campo: undefined },
  {
    status: 409,
    causas: true,
    mensagens: ['Condições aceitas: Causa do campo. (código x)', 'Causa geral. (código y)'],
    campo: ['Causa do campo.'],
  },
  {
    status: 422,
    causas: true,
    mensagens: ['Condições aceitas: Causa do campo. (código x)', 'Causa geral. (código y)'],
    campo: ['Causa do campo.'],
  },
  { status: 500, causas: true, mensagens: ['Título exclusivo.'], campo: undefined },
];

describe('AtendimentoPassoComponent', () => {
  let componente: AtendimentoPassoComponent;
  let fixture: ComponentFixture<AtendimentoPassoComponent>;
  let controller: HttpTestingController;
  let elemento: HTMLElement;
  let detectar: () => void;

  beforeEach(async () => {
    ({ fixture, controller } = await montarPassoDeAtendimento());
    componente = fixture.componentInstance;
    elemento = fixture.nativeElement as HTMLElement;
    detectar = () => fixture.detectChanges();
  });

  afterEach(() => controller.verify());

  it('limpa a recusa dos tipos ao desmarcar todas as condições', () => {
    componente.toggleCondicao(CONDICOES[0], true);
    componente.toggleTipoDeficiencia(TIPOS_DEFICIENCIA[0], true);
    componente.recusas.set(new Map([['tipodeficienciaids', ['Recusa']]]));
    componente.marcarTodasAsCondicoes(false);
    expect(componente.recusas().has('tipodeficienciaids')).toBe(false);
  });

  it('limpa a recusa dos tipos ao retirar a condição PcD removida', () => {
    componente.toggleCondicao(CONDICOES[0], true);
    componente.toggleTipoDeficiencia(TIPOS_DEFICIENCIA[0], true);
    componente.catalogos.condicoes.set([CONDICOES[1]]);
    componente.recusas.set(new Map([['tipodeficienciaids', ['Recusa']]]));
    componente.retirarCondicaoDaOferta(PCD_ID);
    expect(componente.recusas().has('tipodeficienciaids')).toBe(false);
  });

  it('descarta recusas ao editar e reenviar', async () => {
    componente.recusas.set(
      new Map([
        ['recursoids', ['Recusa']],
        ['condicaoids', ['Outra']],
      ]),
    );
    componente.toggleRecurso(RECURSOS[0], true);
    expect(componente.recusas().has('recursoids')).toBe(false);
    const promessa = componente.persistir();
    expect(componente.recusas().size).toBe(0);
    controller.expectOne(ROTA_ATENDIMENTO).flush(null, { status: 204, statusText: 'No Content' });
    await promessa;
  });

  it.each(recusaPorStatus)(
    'mostra a recusa $status (com causas: $causas) conforme o status',
    async ({ status, causas, mensagens, campo }) => {
      const promessa = componente.persistir();
      const recusa = recusaComReferencia(status, 'Título exclusivo.');
      const errors = causas ? causasPorStatus : undefined;
      controller.expectOne(ROTA_ATENDIMENTO).flush({ ...recusa.corpo, errors }, recusa.opcoes);
      const resultado = await promessa;
      expect(resultado.messages).toEqual(mensagens);
      expect(componente.recusas().get('condicaoids')).toEqual(campo);
      expect(componente.recusas().size).toBe(campo ? 1 : 0);
    },
  );

  it('distribui todas as causas da recusa entre campos e resumo', async () => {
    const promessa = componente.persistir();
    const recusa = recusaComReferencia(422, 'Título');
    controller
      .expectOne(ROTA_ATENDIMENTO)
      .flush({ ...recusa.corpo, errors: causasDaRecusa }, recusa.opcoes);
    const resultado = await promessa;
    detectar();
    expect(componente.recusas().get('condicaoids')).toEqual(['Primeira causa.', 'Outra causa.']);
    expect(elemento.querySelector('#recusa-condicaoids')?.textContent).toContain('Outra causa.');
    expect(elemento.querySelector('#recusa-recursoids')?.textContent).toContain('Segunda causa.');
    expect(resultado.messages).toEqual([
      'Condições aceitas: Primeira causa. (código a)',
      'Condições aceitas: Primeira causa. (código duplicada)',
      'Condições aceitas: Outra causa. (código b)',
      'Recursos de acessibilidade oferecidos: Segunda causa. (código c)',
      'Causa geral. (código d)',
      'Causa geral. (código outro)',
      'Campo desconhecido. (código e)',
    ]);
  });
  it('mostra no resumo a causa que também aparece no campo', async () => {
    const promessa = componente.persistir();
    const recusa = recusaComReferencia(422, 'Título');
    const errors = [{ code: 'x', field: 'condicaoIds', message: 'Causa do campo.' }];
    controller.expectOne(ROTA_ATENDIMENTO).flush({ ...recusa.corpo, errors }, recusa.opcoes);
    expect((await promessa).messages).toEqual(['Condições aceitas: Causa do campo. (código x)']);
    expect(componente.recusas().get('condicaoids')).toEqual(['Causa do campo.']);
  });

  it('usa o detalhe como motivo quando não há causas', async () => {
    const promessa = componente.persistir();
    const recusa = recusaComReferencia(422, 'Título');
    controller
      .expectOne(ROTA_ATENDIMENTO)
      .flush({ ...recusa.corpo, detail: 'Motivo da recusa.' }, recusa.opcoes);
    expect((await promessa).messages).toEqual(['Motivo da recusa.']);
  });

  it('mostra apenas o motivo da raiz em falha do servidor', async () => {
    const promessa = componente.persistir();
    const recusa = recusaComReferencia(500, 'Falha do servidor.');
    controller
      .expectOne(ROTA_ATENDIMENTO)
      .flush({ ...recusa.corpo, errors: causasPorStatus }, recusa.opcoes);
    expect((await promessa).messages).toEqual(['Falha do servidor.']);
    expect(componente.recusas().size).toBe(0);
  });
});
