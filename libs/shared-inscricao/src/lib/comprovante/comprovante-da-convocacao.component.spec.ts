import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import type {
  ComprovanteDaConvocacaoDto,
  SituacaoDoVinculoAtivoCodigo,
} from '@uniplus/shared-data/selecao';

import { ComprovanteDaConvocacaoComponent } from './comprovante-da-convocacao.component';
import { comprovanteBase } from './comprovante-da-inscricao.testing';

const { candidato, inscricao, processo, formulario } = comprovanteBase();
const COMPROVANTE: ComprovanteDaConvocacaoDto = {
  candidato,
  processo,
  inscricao: { ...inscricao, numero: 2, total: 2, vale: true, numeroAnterior: 1 },
  convocacao: {
    convocacaoId: '0199e000-0000-7000-8000-0000000000c1',
    faseChave: 'HABILITACAO',
    ofertaCursoId: '0199e000-0000-7000-8000-0000000000f1',
    nomeDoCurso: 'Física, licenciatura, Marabá, noturno',
    modalidadeCodigo: 'LB_EP',
    modalidadeNome: 'Escola pública com baixa renda',
  },
  consultaDeVinculo: {
    situacao: { codigo: 'NAO_SE_APLICA' as SituacaoDoVinculoAtivoCodigo, rotulo: 'Não se aplica' },
    consultadaEm: null,
  },
  formulario,
};

describe('o corpo do comprovante da convocação', () => {
  let fixture: ComponentFixture<ComprovanteDaConvocacaoComponent>;
  let tela: HTMLElement;
  const texto = (elemento: Element | null | undefined): string =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(ComprovanteDaConvocacaoComponent);
    fixture.componentRef.setInput('comprovante', COMPROVANTE);
    fixture.componentRef.setInput('rotaDoEnvio', (numero: number) => ['/envios', numero]);
    fixture.detectChanges();
    tela = fixture.nativeElement as HTMLElement;
  });

  it('identifica a convocação pelo curso e pela modalidade, sem o código da fase', () => {
    expect(texto(tela)).toContain('Física, licenciatura, Marabá, noturno');
    expect(texto(tela)).toContain('LB_EP — Escola pública com baixa renda');
    expect(texto(tela)).not.toContain('HABILITACAO');
  });

  it('nomeia a navegação entre os envios como sendo do formulário', () => {
    const navegacao = tela.querySelector('nav');
    expect(navegacao?.getAttribute('aria-label')).toBe('Envios deste formulário');
    expect(navegacao?.querySelector('a')?.getAttribute('href')).toBe('/envios/1');
  });

  it('põe as seções direto em fragmentos, para o documento as alinhar e separar no papel', () => {
    expect(tela.classList).toContain('documento__fragmento');
    const secoes = [...tela.querySelectorAll('ui-secao-de-documento')].filter(
      (secao) => !secao.parentElement?.closest('ui-secao-de-documento'),
    );
    expect(secoes.length).toBeGreaterThan(2);
    for (const secao of secoes) {
      expect(secao.parentElement?.classList).toContain('documento__fragmento');
    }
  });
});
