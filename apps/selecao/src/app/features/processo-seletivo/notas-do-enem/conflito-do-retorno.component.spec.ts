import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflitoDoRetornoComponent } from './conflito-do-retorno.component';
import { DecisaoDoCursoComponent } from './decisao-do-curso.component';
import { DecisaoDoConflito } from './decisao-do-conflito';
import { umConflito, umCurso } from './conflito-do-retorno.testing';

function montar(conflito = umConflito()) {
  const fixture = TestBed.createComponent(ConflitoDoRetornoComponent);
  fixture.componentRef.setInput('conflito', conflito);
  fixture.componentRef.setInput('escopo', {
    processoId: 'processo',
    etapaId: 'etapa',
    edicao: '2025',
  });
  fixture.componentRef.setInput('prefixoDoId', 'teste');
  fixture.componentRef.setInput('podeResolver', true);
  fixture.detectChanges();
  return fixture;
}
beforeEach(() => {
  TestBed.overrideComponent(DecisaoDoCursoComponent, {
    set: { providers: [{ provide: DecisaoDoConflito, useValue: { registrar: vi.fn() } }] },
  });
});
describe('detalhe do conflito', () => {
  it('mostra o número da inscrição no título', () => {
    expect(montar().nativeElement.querySelector('h3').textContent).toContain('2027000123');
  });
  it('indica inscrição ausente', () => {
    const conflito = umConflito();
    const semNumero = umConflito({ candidato: { ...conflito.candidato, numeroDeInscricao: null } });
    expect(montar(semNumero).nativeElement.querySelector('h3').textContent).toContain(
      'não informado',
    );
  });
  it('mostra nome e CPF mascarado', () => {
    const texto = montar().nativeElement.textContent;
    expect(texto).toContain('Pessoa Candidata de Teste');
    expect(texto).toContain('***.456.789-**');
  });
  it('indica dados sem permissão', () => {
    const conflito = umConflito();
    const semDados = umConflito({
      candidato: { ...conflito.candidato, nome: null, cpfMascarado: null },
    });
    expect(
      montar(semDados).nativeElement.textContent.match(/sem permissão para ver/g),
    ).toHaveLength(2);
  });
  it('ordena cursos pela preferência', () => {
    const segundo = umCurso({ oferta: { id: '2', nome: 'Segundo', ordem: 2 } });
    const primeiro = umCurso({ oferta: { id: '1', nome: 'Primeiro', ordem: 1 } });
    const itens = montar(
      umConflito({ cursos: [segundo, primeiro] }),
    ).nativeElement.querySelectorAll('ol li');
    expect(itens[0].textContent).toContain('1ª opção — Primeiro');
    expect(itens[1].textContent).toContain('2ª opção — Segundo');
  });
  it.each([true, false])('avisa somente quando vigente é %s', (vigente) => {
    const conflito = umConflito({ situacao: { vigente, pendente: true, editavel: false } });
    expect(
      montar(conflito).nativeElement.textContent.includes('o conflito é só para consulta'),
    ).toBe(!vigente);
  });
  it('mostra quadro e decisão para cada curso', () => {
    const cursos = [umCurso(), umCurso({ oferta: { id: '2', nome: 'Outro', ordem: 2 } })];
    const raiz = montar(umConflito({ cursos })).nativeElement as HTMLElement;
    expect(raiz.querySelectorAll('sel-quadro-das-linhas')).toHaveLength(1);
    expect(raiz.querySelectorAll('sel-decisao-do-curso')).toHaveLength(2);
  });
  it('explica a alternativa sem campo numérico', () => {
    const raiz = montar().nativeElement as HTMLElement;
    expect(raiz.textContent).toContain('Esta tela não permite informar nota.');
    expect(raiz.querySelector('input[type=number], input[name*=nota]')).toBeNull();
  });
  it('emite fechamento pelo botão', () => {
    const fixture = montar();
    const fechar = vi.fn();
    fixture.componentInstance.fechar.subscribe(fechar);
    fixture.nativeElement.querySelector('button').click();
    expect(fechar).toHaveBeenCalledOnce();
  });
  it('foca o título', () => {
    const fixture = montar();
    document.body.append(fixture.nativeElement);
    fixture.componentInstance.focarTitulo();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('h3'));
    fixture.nativeElement.remove();
  });
});
