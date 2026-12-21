import { TestBed } from '@angular/core/testing';
import {
  TipoDeOcorrenciaDoLoteCodigo,
  type LoteDeNotasDoEnemDto,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
describe('conflitos do lote', () => {
  it('apresenta resumo, situação e ação acessível', () => {
    const fixture = montar();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('[role=status]')?.textContent).toContain('1 conflito pendente');
    expect(raiz.textContent).toContain('Pendente de decisão');
    expect(raiz.querySelector('tbody button')?.getAttribute('aria-label')).toContain('2027000123');
    fixture.destroy();
    raiz.remove();
  });
  it('abre, atualiza e fecha a comparação devolvendo o foco', async () => {
    const fixture = montar();
    const raiz = fixture.nativeElement as HTMLElement;
    const botao = raiz.querySelector<HTMLButtonElement>('tbody button');
    if (!botao) throw new Error('Botão de comparação ausente');
    botao.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(raiz.querySelector('h3'));
    fixture.componentRef.setInput('conflitos', [
      umConflito({ situacao: { vigente: true, pendente: false, editavel: false } }),
    ]);
    fixture.detectChanges();
    expect(raiz.textContent).toContain('Decidido');
    raiz.querySelector<HTMLButtonElement>('sel-conflito-do-retorno button')?.click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(botao);
    fixture.destroy();
    raiz.remove();
  });
});
