import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SituacaoDaAnaliseDaPessoaCodigo, TipoDeBancaCodigo } from '@uniplus/shared-data/selecao';
import type { ResultadoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { HabilitacaoNoResultadoComponent } from './habilitacao-no-resultado.component';

const habilitacao: NonNullable<ResultadoDaInscricaoDto['habilitacao']> = {
  chamadaNumero: 2,
  analises: [
    {
      assunto: { codigo: TipoDeBancaCodigo.BANCA_ANALISE_DOCUMENTAL, rotulo: 'Documentos' },
      situacao: { codigo: SituacaoDaAnaliseDaPessoaCodigo.INDEFERIDA, rotulo: 'Indeferida' },
      banca: { codigo: 'BANCA', nome: 'Nome da banca' },
      motivos: [
        {
          codigo: 'A',
          descricao: 'Não enviado no prazo',
          itensDoEdital: ['3.1'],
          texto: 'Primeiro\nSegundo',
          documento: { exigencia: 'Comprovante', pessoa: 'Familiar' },
        },
        { codigo: 'B', descricao: 'Outro motivo', itensDoEdital: [], texto: null, documento: null },
      ],
    },
    {
      assunto: { codigo: TipoDeBancaCodigo.BANCA_ENTREVISTA, rotulo: 'Entrevista' },
      situacao: { codigo: SituacaoDaAnaliseDaPessoaCodigo.DEFERIDA, rotulo: 'Rótulo recebido' },
      banca: null,
      motivos: [
        {
          codigo: 'C',
          descricao: 'Relacionado',
          itensDoEdital: [],
          texto: null,
          documento: { exigencia: 'Declaração', pessoa: null },
        },
      ],
    },
  ],
};

function mostrar(): HTMLElement {
  const tela = TestBed.createComponent(HabilitacaoNoResultadoComponent);
  tela.componentRef.setInput('habilitacao', habilitacao);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

describe('habilitação no resultado', () => {
  it('mostra análises e motivos com os textos recebidos', () => {
    const elemento = mostrar();
    expect(elemento.textContent).toContain('Chamada: 2');
    expect(elemento.textContent).toContain('Documentos: Indeferida');
    expect(elemento.textContent).toContain('Entrevista: Rótulo recebido');
    expect(elemento.textContent).toContain('Motivo: Não enviado no prazo');
    expect(elemento.textContent).toContain('Motivo: Outro motivo');
    expect(elemento.textContent).not.toContain('Nome da banca');
    expect(elemento.textContent).toContain('3.1');
    expect(elemento.querySelector('.whitespace-pre-line')?.textContent).toBe('Primeiro\nSegundo');
  });

  it('identifica o documento conforme a situação e mostra a pessoa quando informada', () => {
    const elemento = mostrar();
    expect(elemento.textContent).toContain('Documento não aceito: Comprovante');
    expect(elemento.textContent).toContain('Documento relacionado: Declaração');
    expect(elemento.textContent).toContain('Pessoa: Familiar');
    expect(elemento.textContent?.match(/Pessoa:/g)).toHaveLength(1);
    expect(elemento.querySelectorAll('.whitespace-pre-line')).toHaveLength(1);
  });
});
