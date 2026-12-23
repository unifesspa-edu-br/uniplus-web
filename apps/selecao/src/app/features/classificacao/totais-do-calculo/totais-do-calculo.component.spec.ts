import { TestBed } from '@angular/core/testing';
import {
  SituacaoDaOfertaNoCalculoCodigo,
  type DetalheDoCalculoDaClassificacao,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { curso, detalheDoCalculo, modalidade } from './calculo.testing';
import { TotaisDoCalculoComponent } from './totais-do-calculo.component';

function mostrar(calculo: DetalheDoCalculoDaClassificacao, nivel: 2 | 3 = 2): HTMLElement {
  const fixture = TestBed.createComponent(TotaisDoCalculoComponent);
  fixture.componentRef.setInput('calculo', calculo);
  fixture.componentRef.setInput('nivelDoTitulo', nivel);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const texto = (elemento: Element | null) => elemento?.textContent?.replace(/\s+/g, ' ').trim();

const INTERROMPIDO = detalheDoCalculo({
  totais: {
    ...detalheDoCalculo().totais,
    emListaDeEspera: null,
    cursosInterrompidosPorEmpate: 1,
  },
  cursos: [
    curso({
      situacao: {
        codigo: SituacaoDaOfertaNoCalculoCodigo.INTERROMPIDA_POR_EMPATE,
        rotulo: 'Interrompida por empate',
      },
      pessoasNaListaDeEspera: null,
      empatesSemCriterio: 2,
      modalidades: [modalidade('AC', { pessoasNaListaDeEspera: null })],
    }),
  ],
});

describe('TotaisDoCalculoComponent', () => {
  it('mostra os totais gerais e uma tabela por curso, com a modalidade por código e nome', () => {
    const tela = mostrar(detalheDoCalculo());

    expect(texto(tela.querySelector('dl'))).toContain('Inscrições120');
    expect(texto(tela.querySelector('h3'))).toBe('Medicina — Concluída');
    expect(texto(tela.querySelector('tbody th'))).toBe('AC — Ampla concorrência');
    expect(tela.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(tela.querySelector('ui-alert')).toBeNull();
    expect(texto(tela)).not.toContain('Empates que nenhum critério');
  });

  it('diz que a lista de espera não foi calculada, em vez de zero, e avisa do empate', () => {
    const tela = mostrar(INTERROMPIDO);

    expect(texto(tela.querySelector('dl'))).toContain('Na lista de esperaNão calculada');
    expect(texto(tela.querySelector('td[data-label="Na lista de espera"]'))).toBe('Não calculada');
    expect(texto(tela.querySelector('ui-alert'))).toContain('Cursos interrompidos: 1');
    expect(texto(tela)).toContain('Empates que nenhum critério do edital resolveu: 2.');
  });

  it('desce um nível nos títulos quando entra dentro de outra seção', () => {
    const tela = mostrar(detalheDoCalculo(), 3);

    expect(tela.querySelector('h2')).toBeNull();
    expect(texto(tela.querySelector('h3'))).toBe('Totais do cálculo');
    expect(tela.querySelector('h4')).not.toBeNull();
  });
});
