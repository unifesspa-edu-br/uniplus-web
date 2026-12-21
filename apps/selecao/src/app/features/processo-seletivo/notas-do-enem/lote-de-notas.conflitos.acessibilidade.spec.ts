import { TestBed } from '@angular/core/testing';
import {
  TipoDeOcorrenciaDoLoteCodigo,
  type LoteDeNotasDoEnemDto,
} from '@uniplus/shared-data/selecao';
import { beforeEach, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import { LoteDeNotasComponent } from './lote-de-notas.component';
import { DecisaoDoCursoComponent } from './decisao-do-curso.component';
import { DecisaoDoConflito } from './decisao-do-conflito';
import { umConflito } from './conflito-do-retorno.testing';

function montar() {
  const conflito = umConflito();
  const fixture = TestBed.createComponent(LoteDeNotasComponent);
  fixture.componentRef.setInput('lote', {
    id: conflito.loteId,
    ausentes: null,
    ocorrencias: [
      {
        tipo: { codigo: TipoDeOcorrenciaDoLoteCodigo.CONFLITO, rotulo: 'Conflito' },
        inscricaoId: conflito.candidato.inscricaoId,
        numeroDeInscricao: conflito.candidato.numeroDeInscricao,
        numerosDasLinhas: [12],
        nomeDoCandidato: null,
        cpfMascarado: null,
        sexo: null,
        ofertas: null,
      },
    ],
  } as unknown as LoteDeNotasDoEnemDto);
  fixture.componentRef.setInput('conflitos', [conflito]);
  fixture.detectChanges();
  document.body.append(fixture.nativeElement);
  return fixture;
}
beforeEach(() =>
  TestBed.overrideComponent(DecisaoDoCursoComponent, {
    set: { providers: [{ provide: DecisaoDoConflito, useValue: { registrar: vi.fn() } }] },
  }),
);
it('não apresenta violações de acessibilidade na aba e na comparação', async () => {
  const fixture = montar();
  const raiz = fixture.nativeElement as HTMLElement;
  expect((await axe.run(raiz, { rules: { region: { enabled: false } } })).violations).toEqual([]);
  raiz.querySelector<HTMLButtonElement>('tbody button')?.click();
  fixture.detectChanges();
  await fixture.whenStable();
  expect((await axe.run(raiz, { rules: { region: { enabled: false } } })).violations).toEqual([]);
  fixture.destroy();
  raiz.remove();
});
