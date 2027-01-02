import { TestBed } from '@angular/core/testing';
import {
  DocumentosEAtosDoProcessoApi,
  type ConferenciaDoResultadoPreliminar,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDePublicacaoAntecipadaComponent } from './confirmacao-de-publicacao-antecipada.component';
import type { ModoDaChamada } from './modo-da-publicacao';

const INICIO = '2027-02-10T12:00:00Z';
const NAO_LEU = 'Não foi possível ler as datas previstas';
const MUDOU = 'A situação desta chamada mudou. Confira de novo antes de publicar.';
const IMPEDIMENTOS = [
  { codigo: 'a', mensagem: 'O envio dos documentos ainda não terminou.' },
  { codigo: 'b', mensagem: 'Faltam 2 avaliações.' },
];

/** A conferência como a página a tinha quando o formulário foi preenchido. */
const DA_PAGINA = {
  chamadaNumero: 1,
  faseNome: 'Habilitação',
  ciclo: 1,
  totalDePessoas: 45,
  inicioDaFase: INICIO,
  prazoPrevisto: { inicio: '2027-02-10T11:00:00Z', fim: '2027-02-12T12:00:00Z' },
  impedimentos: [],
  podePublicar: true,
} as Partial<ConferenciaDoResultadoPreliminar> as ConferenciaDoResultadoPreliminar;

const MODO = {
  tipo: 'chamada',
  chamada: { processoId: 'processo', faseId: 'fase', chamadaId: 'chamada', produtoId: 'produto' },
  conferencia: DA_PAGINA,
} as Partial<ModoDaChamada> as ModoDaChamada;

const resposta = (extra: Partial<ConferenciaDoResultadoPreliminar> = {}) =>
  of({ ok: true, data: { ...DA_PAGINA, ...extra } });

describe('Confirmação de publicação antecipada do resultado de uma chamada', () => {
  const consultar = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-02-10T11:59:59Z'));
    consultar.mockReset().mockReturnValue(resposta());
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DocumentosEAtosDoProcessoApi,
          useValue: { obterConferenciaDaChamada: consultar },
        },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  /** Abre a confirmação e anota, a cada aviso, se ela ainda estava aberta. */
  async function abrir(semResposta = false) {
    const fixture = TestBed.createComponent(ConfirmacaoDePublicacaoAntecipadaComponent);
    const confirmado = vi.fn();
    const recusada = vi.fn();
    const abertaAoRecusar: boolean[] = [];
    fixture.componentInstance.confirmado.subscribe(confirmado);
    fixture.componentInstance.recusada.subscribe((mensagens) => {
      abertaAoRecusar.push(fixture.componentInstance.aberto());
      recusada(mensagens);
    });
    fixture.componentRef.setInput('processoId', 'processo');
    fixture.componentRef.setInput('modo', MODO);
    fixture.componentRef.setInput('semResposta', semResposta);
    fixture.componentRef.setInput('aberto', true);
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const texto = () => (raiz.textContent ?? '').replace(/\s+/g, ' ');
    const clicar = (seletor: string) => {
      const alvo = raiz.querySelector<HTMLElement>(seletor);
      expect(alvo).not.toBeNull();
      alvo?.click();
      fixture.detectChanges();
    };
    const publicar = () => clicar('[data-testid="confirm-dialog-confirm"]');
    const aberta = () => fixture.componentInstance.aberto();
    return {
      fixture,
      raiz,
      texto,
      clicar,
      publicar,
      aberta,
      confirmado,
      recusada,
      abertaAoRecusar,
    };
  }

  it('antes do início, mostra a data e o fim do recurso e só publica com a caixa marcada', async () => {
    const janela = await abrir();

    expect(janela.texto()).toContain('A fase começa em 10/02/2027, 09:00.');
    expect(janela.texto()).toContain('o recurso seria aceito antes de 12/02/2027, 09:00.');
    janela.publicar();
    expect(janela.texto()).toContain('Confirme que quer publicar antes da data prevista.');
    expect(janela.confirmado).not.toHaveBeenCalled();
    expect(janela.aberta()).toBe(true);

    janela.clicar('input[type="checkbox"]');
    janela.publicar();
    expect(janela.confirmado).toHaveBeenCalledOnce();
    expect(consultar).toHaveBeenCalledExactlyOnceWith(MODO.chamada);
  });

  it('usa as datas e o total relidos, e não os da página, na mensagem e no aviso', async () => {
    const prazoPrevisto = { inicio: '2027-02-11T11:00:00Z', fim: '2027-02-15T12:00:00Z' };
    consultar.mockReturnValue(
      resposta({ inicioDaFase: '2027-02-11T12:00:00Z', totalDePessoas: 46, prazoPrevisto }),
    );

    const janela = await abrir();

    expect(janela.texto()).toContain('46 pessoas.');
    expect(janela.texto()).toMatch(/antes de 15\/02\/2027.{0,3}09:00\. A publicação não pode/);
    expect(janela.texto()).toContain('A fase começa em 11/02/2027, 09:00.');
    expect(janela.texto()).toContain('o recurso seria aceito antes de 15/02/2027, 09:00.');
    expect(janela.texto()).not.toContain('12/02/2027');
  });

  it('sem recurso, mostra só a data prevista e pede a confirmação', async () => {
    consultar.mockReturnValue(resposta({ prazoPrevisto: null }));

    const janela = await abrir();

    expect(janela.texto()).toContain('A fase começa em 10/02/2027, 09:00.');
    expect(janela.texto()).toContain('Não há prazo de recurso previsto para mostrar.');
    expect(janela.texto()).not.toContain('o recurso seria aceito');
    janela.publicar();
    expect(janela.confirmado).not.toHaveBeenCalled();
    janela.clicar('input[type="checkbox"]');
    janela.publicar();
    expect(janela.confirmado).toHaveBeenCalledOnce();
  });

  it.each([null, '2027-02-10T11:00:00Z'])(
    'sem data declarada ou com a fase já iniciada, publica sem pedir a caixa: %s',
    async (inicioDaFase) => {
      consultar.mockReturnValue(resposta({ inicioDaFase }));

      const janela = await abrir();

      expect(janela.raiz.querySelector('input[type="checkbox"]')).toBeNull();
      janela.publicar();
      expect(janela.confirmado).toHaveBeenCalledOnce();
    },
  );

  it('ao repetir o pedido sem resposta, não relê nem pede a caixa', async () => {
    const janela = await abrir(true);

    expect(janela.raiz.querySelector('input[type="checkbox"]')).toBeNull();
    janela.publicar();
    expect(janela.confirmado).toHaveBeenCalledOnce();
    expect(consultar).not.toHaveBeenCalled();
  });

  it('com dois impedimentos, fecha antes de devolver os dois na ordem e não publica', async () => {
    consultar.mockReturnValue(resposta({ podePublicar: false, impedimentos: IMPEDIMENTOS }));

    const janela = await abrir();

    expect(janela.recusada).toHaveBeenCalledExactlyOnceWith(
      IMPEDIMENTOS.map(({ mensagem }) => mensagem),
    );
    expect(janela.abertaAoRecusar).toEqual([false]);
    expect(janela.aberta()).toBe(false);
    expect(janela.confirmado).not.toHaveBeenCalled();
  });

  it.each([{ ciclo: 2 }, { podePublicar: false }])(
    'recusada sem impedimento, diz que a situação da chamada mudou: %o',
    async (mudanca) => {
      consultar.mockReturnValue(resposta(mudanca));

      const janela = await abrir();

      expect(janela.recusada).toHaveBeenCalledExactlyOnceWith([MUDOU]);
      expect(janela.aberta()).toBe(false);
    },
  );

  it.each([
    of({ ok: false }),
    resposta({ inicioDaFase: undefined }),
    resposta({ inicioDaFase: 'data inválida' }),
    resposta({ prazoPrevisto: undefined }),
    resposta({ prazoPrevisto: { inicio: INICIO, fim: 'data inválida' } }),
    resposta({ prazoPrevisto: { inicio: 'data inválida', fim: INICIO } }),
  ])('sem ler as datas, não publica e permite ler de novo', async (falha) => {
    consultar.mockReturnValueOnce(falha);
    const janela = await abrir();

    expect(janela.texto()).toContain(NAO_LEU);
    janela.publicar();
    expect(janela.confirmado).not.toHaveBeenCalled();
    expect(janela.aberta()).toBe(true);

    janela.clicar('[tabindex="-1"] button');
    await Promise.resolve();
    janela.fixture.detectChanges();
    expect(janela.texto()).toContain('A fase começa em');
    expect(janela.recusada).not.toHaveBeenCalled();
  });
});
