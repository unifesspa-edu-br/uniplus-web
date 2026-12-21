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

describe('variações dos conflitos', () => {
  it.each([
    [true, true, 'Comparar e decidir'],
    [true, false, 'Ver comparação'],
    [false, true, 'Ver comparação'],
    [false, false, 'Ver comparação'],
  ])('apresenta a ação conforme permissão %s e edição %s', (podeResolver, editavel, texto) => {
    const fixture = montar();
    fixture.componentRef.setInput('podeResolver', podeResolver);
    fixture.componentRef.setInput('conflitos', [
      umConflito({ situacao: { vigente: true, pendente: true, editavel } }),
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('tbody button').textContent).toContain(texto);
    const botoes = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      'td[data-label="Ação"] button',
    );
    expect(botoes.length).toBeGreaterThan(0);
    for (const botao of botoes) {
      expect(botao.getAttribute('aria-label')).toMatch(
        new RegExp(`^${botao.textContent?.trim()} `),
      );
    }
    fixture.nativeElement.remove();
    fixture.destroy();
  });
  it('identifica importação que já não vale', () => {
    const fixture = montar();
    fixture.componentRef.setInput('conflitos', [
      umConflito({ situacao: { vigente: false, pendente: false, editavel: false } }),
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Importação que já não vale');
    fixture.nativeElement.remove();
    fixture.destroy();
  });
  it('exclui conflito de outro lote do resumo e da tabela', () => {
    const fixture = montar();
    fixture.componentRef.setInput('conflitos', [umConflito(), umConflito({ loteId: 'outro' })]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=status]').textContent).toContain(
      '1 conflito pendente de 1',
    );
    expect(fixture.nativeElement.querySelectorAll('tbody button')).toHaveLength(1);
    fixture.nativeElement.remove();
    fixture.destroy();
  });
  it('abre o detalhe sem formulário quando o escopo é nulo', () => {
    const fixture = montar();
    fixture.componentRef.setInput('podeResolver', true);
    fixture.nativeElement.querySelector('tbody button').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('sel-conflito-do-retorno')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('textarea')).toBeNull();
    fixture.nativeElement.remove();
    fixture.destroy();
  });
  it('mantém as colunas originais quando não há conflitos', () => {
    const fixture = montar();
    fixture.componentRef.setInput('conflitos', []);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    expect([...raiz.querySelectorAll('thead th')].map((item) => item.textContent?.trim())).toEqual([
      'Nº de inscrição',
      'Candidato',
      'Curso',
      'CPF',
      'Linhas',
    ]);
    expect(raiz.querySelector('[role=status]')).toBeNull();
    raiz.remove();
    fixture.destroy();
  });
});

describe('atualização da comparação', () => {
  it('mostra marcador acessível nas duas colunas sem conflito correspondente', () => {
    const fixture = montar();
    const lote = fixture.componentInstance.lote();
    const ocorrencia = lote.ocorrencias?.[0];
    if (!ocorrencia) throw new Error('Ocorrência ausente');
    fixture.componentRef.setInput('lote', {
      ...lote,
      ocorrencias: [
        ocorrencia,
        {
          ...ocorrencia,
          inscricaoId: 'outra',
          numeroDeInscricao: '9999999999',
        },
      ],
    });
    fixture.detectChanges();
    const celulas = fixture.nativeElement.querySelectorAll(
      'tbody tr:nth-child(2) td[data-label="Situação"], tbody tr:nth-child(2) td[data-label="Ação"]',
    ) as NodeListOf<HTMLElement>;
    expect(celulas).toHaveLength(2);
    for (const celula of celulas) {
      expect(celula.querySelector('[aria-hidden=true]')?.textContent).toBe('—');
      expect(celula.querySelector('.sr-only')?.textContent).toBe('sem comparação disponível');
    }
    fixture.nativeElement.remove();
    fixture.destroy();
  });
  it('fecha o detalhe ao trocar de lote', () => {
    const fixture = montar();
    fixture.nativeElement.querySelector('tbody button').click();
    fixture.detectChanges();
    fixture.componentRef.setInput('lote', { ...fixture.componentInstance.lote(), id: 'outro' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('sel-conflito-do-retorno')).toBeNull();
    fixture.nativeElement.remove();
    fixture.destroy();
  });
  it('fecha o detalhe ao trocar de aba', () => {
    const fixture = montar();
    const lote = fixture.componentInstance.lote();
    const ocorrencia = lote.ocorrencias?.[0];
    if (!ocorrencia) throw new Error('Ocorrência ausente');
    fixture.componentRef.setInput('lote', {
      ...lote,
      ocorrencias: [
        ocorrencia,
        {
          ...ocorrencia,
          tipo: { codigo: TipoDeOcorrenciaDoLoteCodigo.LINHA_SEM_INSCRITO, rotulo: 'Linha' },
        },
      ],
    });
    fixture.detectChanges();
    const abas = fixture.nativeElement.querySelectorAll(
      '[role=tab]',
    ) as NodeListOf<HTMLButtonElement>;
    abas[1].click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('tbody button').click();
    fixture.detectChanges();
    abas[0].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('sel-conflito-do-retorno')).toBeNull();
    fixture.nativeElement.remove();
    fixture.destroy();
  });
  it('atualiza situação, resumo e detalhe quando chega uma decisão', () => {
    const fixture = montar();
    fixture.nativeElement.querySelector('tbody button').click();
    fixture.detectChanges();
    const conflito = umConflito();
    fixture.componentRef.setInput('conflitos', [
      {
        ...conflito,
        situacao: { vigente: true, pendente: false, editavel: true },
        cursos: [
          {
            ...conflito.cursos[0],
            decisaoVigente: {
              id: '1',
              numeroDaLinha: 12,
              decididoPorNome: 'Pessoa Exemplo',
              decididoEm: '2027-01-01',
            },
          },
        ],
      },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('td[data-label="Situação"]').textContent).toContain(
      'Decidido',
    );
    expect(fixture.nativeElement.querySelector('[role=status]').textContent).toContain(
      'Nenhum conflito pendente',
    );
    expect(fixture.nativeElement.querySelector('sel-conflito-do-retorno').textContent).toContain(
      'Decisão vigente: linha 12',
    );
    fixture.nativeElement.remove();
    fixture.destroy();
  });
});

it('reinicia o detalhe ao abrir outro conflito', async () => {
  const fixture = montar();
  const raiz = fixture.nativeElement as HTMLElement;
  const lote = fixture.componentInstance.lote();
  const primeira = lote.ocorrencias?.[0];
  if (!primeira) throw new Error('Ocorrência ausente');
  const segundo = umConflito({
    ocorrenciaId: 'outro',
    candidato: { ...umConflito().candidato, inscricaoId: 'outra', numeroDeInscricao: '9999999999' },
  });
  fixture.componentRef.setInput('lote', {
    ...lote,
    ocorrencias: [primeira, { ...primeira, inscricaoId: 'outra', numeroDeInscricao: '9999999999' }],
  });
  fixture.componentRef.setInput('conflitos', [umConflito(), segundo]);
  fixture.componentRef.setInput('podeResolver', true);
  fixture.componentRef.setInput('escopo', {
    processoId: 'processo',
    etapaId: 'etapa',
    edicao: '2025',
  });
  fixture.detectChanges();
  raiz.querySelectorAll<HTMLButtonElement>('tbody button')[0].click();
  fixture.detectChanges();
  const campo = raiz.querySelector('textarea') as HTMLTextAreaElement;
  campo.value = 'Justificativa do primeiro';
  campo.dispatchEvent(new Event('input', { bubbles: true }));
  raiz.querySelectorAll<HTMLButtonElement>('tbody button')[1].click();
  fixture.detectChanges();
  await fixture.whenStable();
  expect(raiz.querySelector('textarea')?.value).toBe('');
  expect(raiz.querySelector('sel-alerta-de-recusa')).toBeNull();
  expect(raiz.textContent).not.toContain('Decisão registrada');
  expect(document.activeElement).toBe(raiz.querySelector('h3'));
  fixture.destroy();
  raiz.remove();
});
