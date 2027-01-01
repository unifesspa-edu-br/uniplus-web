import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CursosDaInscricaoNoCalculoComponent } from './cursos-da-inscricao-no-calculo.component';
import type { CursoDaInscricaoNoCalculo } from './curso-da-inscricao-no-calculo';

function montar(cursos: readonly CursoDaInscricaoNoCalculo[]): HTMLElement {
  const tela = TestBed.createComponent(CursosDaInscricaoNoCalculoComponent);
  tela.componentRef.setInput('cursos', cursos);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

const CURSO_COM_DADOS: CursoDaInscricaoNoCalculo = {
  opcao: 1,
  nome: 'Curso fictício',
  eliminada: false,
  posicao: 2,
  notaFinal: 740.5,
  notaSemAcrescimo: 700.25,
  acrescimoAplicado: true,
  situacao: { rotulo: 'Classificada' },
  modalidades: [{ nome: 'Ampla concorrência' }],
  vaga: {
    modalidadeDaVaga: { nome: 'Ampla concorrência' },
    modalidadeUtilizada: { nome: 'Cotas' },
    remanejada: true,
  },
  colocacoesNaListaDeEspera: [{ modalidade: { nome: 'Cotas' }, colocacao: 3 }],
  desempate: { rotulo: 'Maior nota em área', area: { rotulo: 'Redação' } },
  empateSemCriterio: 1,
  causas: [],
  edicoes: [
    {
      edicao: '2024',
      situacao: { rotulo: 'Válida' },
      valor: 612.5,
      valorSemAcrescimo: 580.75,
      usada: true,
      motivoDaEscolha: { rotulo: 'Maior nota' },
      areaDoDesempate: { rotulo: 'Redação' },
      zeroPorAusencia: false,
      causas: [],
      notasDasAreas: [{ area: { rotulo: 'Matemática' }, nota: 620.5, presente: true }],
    },
  ],
};

const CURSO_SEM_DADOS: CursoDaInscricaoNoCalculo = {
  opcao: 2,
  nome: 'Outro curso',
  eliminada: true,
  posicao: null,
  notaFinal: null,
  notaSemAcrescimo: null,
  acrescimoAplicado: null,
  empateSemCriterio: null,
  causas: [],
};

describe('CursosDaInscricaoNoCalculoComponent', () => {
  it('mostra modalidade, vaga remanejada, lista de espera, edição usada e notas das áreas', () => {
    const texto = montar([CURSO_COM_DADOS]).textContent ?? '';

    expect(texto).toContain('Ampla concorrência');
    expect(texto).toContain('Modalidade da vaga');
    expect(texto).toContain('Modalidade utilizada');
    expect(texto).toContain('Remanejada');
    expect(texto).toContain('Cotas — 3');
    expect(texto).toContain('ENEM 2024');
    expect(texto).toContain('Edição usada');
    expect(texto).toContain('Matemática — 620,5 — Presente');
  });

  it('mostra os quatro valores com vírgula', () => {
    const texto = montar([CURSO_COM_DADOS]).textContent ?? '';

    expect(texto).toContain('740,5');
    expect(texto).toContain('700,25');
    expect(texto).toContain('612,5');
    expect(texto).toContain('580,75');
    expect(texto).not.toContain('740.5');
    expect(texto).not.toContain('612.5');
  });

  it('sem cursos, não escreve nada', () => {
    const tela = montar([]);

    expect(tela.textContent?.trim()).toBe('');
    expect(tela.querySelector('h4')).toBeNull();
  });

  it('campos nulos não geram título vazio', () => {
    const tela = montar([CURSO_SEM_DADOS]);
    const texto = tela.textContent ?? '';

    expect(texto).toContain('2ª opção — Outro curso');
    for (const rotulo of [
      'Posição',
      'Nota final',
      'Nota sem acréscimo',
      'Situação',
      'Desempate',
      'Empate sem critério',
      'Modalidades',
      'Vaga',
      'Lista de espera',
      'Causas',
    ]) {
      expect(texto).not.toContain(rotulo);
    }
    const titulos = Array.from(tela.querySelectorAll('dt'), (dt) => dt.textContent?.trim());
    expect(titulos.every((titulo) => !!titulo)).toBe(true);
  });
});
