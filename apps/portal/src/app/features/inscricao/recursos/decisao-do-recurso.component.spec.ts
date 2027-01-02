import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  type DecisaoContestavelDto,
  type DecisaoPublicadaDto,
  type RecursoDto,
  RecursosDaInscricaoApi,
} from '@uniplus/shared-data/selecao';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import { NEVER, Observable, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { DecisaoDoRecursoComponent } from './decisao-do-recurso.component';
import { CLASSIFICACAO, NOTA } from './recurso.testing';

const ESPERA = 'A decisão do recurso aparece aqui depois da publicação do resultado definitivo.';
const PUBLICADA: DecisaoPublicadaDto = {
  decisao: CLASSIFICACAO.decisao,
  resultado: {
    codigo: 'INDEFERIDO' as DecisaoPublicadaDto['resultado']['codigo'],
    rotulo: 'Indeferido',
  },
  motivo: {
    codigo: 'M',
    descricao: 'Critério não atendido',
    itensDoEdital: ['item 2.1', 'item 3.2'],
  },
  justificativa: 'Primeiro parágrafo.\n\nSegundo <b>parágrafo</b>.',
  banca: { codigo: 'B', nome: 'Banca de classificação' },
  unidadeResponsavel: 'Unidade fictícia',
  publicadaEm: '2027-01-27T14:05:09Z',
};

function recurso(decisoesPublicadas?: readonly DecisaoPublicadaDto[]): RecursoDto {
  return {
    prazoDeRecursoId: 'prazo',
    versao: 1,
    apresentadaEm: '2027-01-27T14:05:09Z',
    podeAlterar: false,
    decisoes: [CLASSIFICACAO.decisao, NOTA.decisao],
    respostas: {},
    grupos: {},
    aceites: [],
    documentos: [],
    decisoesPublicadas,
  };
}

const lido = (dado: RecursoDto) => of(apiOk(dado, 200, new HttpHeaders()));
const falhou = () =>
  of(
    apiFailure(
      {
        type: 'about:blank',
        title: 'Erro interno do servidor',
        status: 500,
        code: 'uniplus.internal.unexpected',
        traceId: '',
      },
      500,
      new HttpHeaders(),
    ),
  );

async function abrir(
  leitura: Observable<unknown>,
  contestaveis: readonly DecisaoContestavelDto[] = [CLASSIFICACAO, NOTA],
) {
  const obter = vi.fn().mockReturnValue(leitura);
  TestBed.configureTestingModule({
    providers: [{ provide: RecursosDaInscricaoApi, useValue: { obter } }],
  });
  const fixture = TestBed.createComponent(DecisaoDoRecursoComponent);
  fixture.componentRef.setInput('identificacao', {
    processoSeletivoId: 'processo',
    prazoDeRecursoId: 'prazo',
  });
  fixture.componentRef.setInput('contestaveis', contestaveis);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  if (leitura !== NEVER) await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, obter, tela: fixture.nativeElement as HTMLElement };
}

const vezes = (tela: HTMLElement, texto: string) =>
  (tela.textContent ?? '').split(texto).length - 1;
const textos = (tela: HTMLElement, seletor: string) =>
  [...tela.querySelectorAll(seletor)].map((item) => item.textContent?.trim());

describe('decisão do recurso', () => {
  it.each([
    ['lista vazia', []],
    ['campo ausente', undefined],
  ])('mostra o texto de espera em cada decisão contestada, com %s', async (_nome, publicadas) => {
    const { tela, obter } = await abrir(lido(recurso(publicadas)));

    expect(vezes(tela, ESPERA)).toBe(2);
    expect(tela.querySelector('dl')).toBeNull();
    expect(obter).toHaveBeenCalledWith({
      processoSeletivoId: 'processo',
      prazoDeRecursoId: 'prazo',
    });
  });

  it('não mostra o texto de espera antes de a leitura terminar', async () => {
    const { tela } = await abrir(NEVER);

    expect(tela.querySelector('[role="status"]')?.textContent).toContain('Carregando a decisão');
    expect(vezes(tela, ESPERA)).toBe(0);
  });

  it('mostra a publicada sob a decisão contestada e a espera na outra', async () => {
    const { tela } = await abrir(lido(recurso([PUBLICADA])));

    expect(textos(tela, 'h3')).toEqual([
      'Classificação (Resultado Final)',
      'Nota da etapa (Resultado Final)',
    ]);
    const depoisDoPrimeiro = tela.querySelector('h3')?.nextElementSibling;
    expect(depoisDoPrimeiro?.textContent).toContain('Indeferido');
    expect(vezes(tela, ESPERA)).toBe(1);
  });

  it('mostra os dados publicados na ordem, sem texto de espera', async () => {
    const outra = { ...PUBLICADA, decisao: NOTA.decisao };
    const { tela } = await abrir(lido(recurso([outra, PUBLICADA])));

    expect(textos(tela.querySelector('dl') as HTMLElement, 'dt')).toEqual([
      'Resultado',
      'Motivo',
      'Itens do edital',
      'Justificativa',
      'Banca',
      'Unidade responsável',
      'Publicada em',
    ]);
    expect(textos(tela, 'li').slice(0, 2)).toEqual(['item 2.1', 'item 3.2']);
    expect(tela.textContent).toContain('Banca de classificação');
    expect(tela.textContent).toContain('Unidade fictícia');
    expect(tela.textContent).toContain('27/01/2027');
    expect(vezes(tela, ESPERA)).toBe(0);
  });

  it('mantém as quebras de linha da justificativa e mostra a marcação como texto', async () => {
    const { tela } = await abrir(lido(recurso([PUBLICADA])));

    expect(tela.textContent).toContain(PUBLICADA.justificativa);
    expect(tela.querySelector('b')).toBeNull();
  });

  it.each([
    ['sem motivo', null, ['Motivo', 'Itens do edital']],
    [
      'com motivo sem itens',
      { codigo: 'M', descricao: 'Motivo', itensDoEdital: [] },
      ['Itens do edital'],
    ],
  ])('não deixa rótulo vazio na decisão %s', async (_nome, motivo, ausentes) => {
    const { tela } = await abrir(lido(recurso([{ ...PUBLICADA, motivo }])));

    for (const rotulo of ausentes) expect(textos(tela, 'dt')).not.toContain(rotulo);
    expect(tela.textContent).not.toContain('Não informado');
  });

  it('mantém o título genérico quando a lista não traz a decisão contestada', async () => {
    const { tela } = await abrir(lido(recurso([PUBLICADA])), [NOTA]);

    expect(textos(tela, 'h3')[0]).toBe('Decisão contestada');
    expect(tela.textContent).toContain('Indeferido');
  });

  it('mostra a falha sem o texto de espera e, na nova tentativa, foca o título', async () => {
    const { fixture, tela, obter } = await abrir(falhou());

    expect(tela.textContent).toContain('Não foi possível carregar a decisão do recurso');
    expect(vezes(tela, ESPERA)).toBe(0);
    obter.mockReturnValue(lido(recurso([])));
    const tentar = [...tela.querySelectorAll('button')].find((botao) =>
      botao.textContent?.includes('Tentar novamente'),
    );
    tentar?.focus();
    tentar?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(vezes(tela, ESPERA)).toBe(2);
    expect(document.activeElement).toBe(tela.querySelector('h2'));
  });
});
