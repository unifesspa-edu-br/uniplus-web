import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import type { ConfirmacaoDeGravacao } from '../wizard/passo-do-wizard';
import type { ValidacaoDoPasso } from '../wizard/processo-seletivo.models';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { GravacaoDoProcesso } from '../wizard/shared/gravacao/gravacao-do-processo';
import { gravarNoPasso } from '../wizard/shared/gravacao/gravacao-no-passo';
import { ReleituraDoSnapshot } from '../wizard/shared/releitura-do-snapshot.service';
import { ConducaoDoWizard } from './conducao-do-wizard.service';
import { FocoDoEditor } from './foco-do-editor.service';

const RESUMO: ConfirmacaoDeGravacao = {
  titulo: 'Gravar classificação',
  aviso: 'Confira.',
  itens: [],
  rotuloDeConfirmar: 'Gravar',
};

describe('gravação em curso entre passos', () => {
  let store: ProcessoSeletivoStore;
  let conducao: ConducaoDoWizard;
  let liberarGravacao: () => void;
  let liberarReleitura: () => void;
  let persistir: Mock<() => Promise<ValidacaoDoPasso>>;
  let reler: ReturnType<typeof vi.fn>;
  let gravarAposAClassificacao: Mock<() => Promise<ValidacaoDoPasso>>;

  function prepararReleitura(): void {
    const releitura = new Promise<void>((resolve) => {
      liberarReleitura = resolve;
    });
    reler = vi.fn(async () => {
      await releitura;
      store.classificacao.gravada.set({
        estado: 'com-quadro',
        resolucao: 'Resolução',
        grupos: [],
        confirmada: true,
      });
      return 'lida' as const;
    });
  }

  function prepararServicos(): void {
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        ConducaoDoWizard,
        GravacaoDoProcesso,
        { provide: ReleituraDoSnapshot, useValue: { reler } },
        {
          provide: FocoDoEditor,
          useValue: { revelarErro: vi.fn(), revelarRecusaDaGravacao: vi.fn() },
        },
        { provide: PermissoesService, useValue: { tem: () => true } },
      ],
    });
    store = TestBed.inject(ProcessoSeletivoStore);
    conducao = TestBed.inject(ConducaoDoWizard);
  }

  function prepararPersistencia(): void {
    const gravacao = new Promise<void>((resolve) => {
      liberarGravacao = resolve;
    });
    persistir = vi.fn(() =>
      gravarNoPasso(store, async () => {
        await gravacao;
        return { valid: true };
      }),
    );
  }

  function prepararPassos(): void {
    gravarAposAClassificacao = vi.fn(async () => ({ valid: true }));
    conducao.conectar(
      signal([
        { validar: () => ({ valid: true }), persistir },
        { validar: () => ({ valid: true }), gravarAposAClassificacao },
      ]),
    );
    store.classificacao.desempatePendenteDeGravacao.set(true);
    store.classificacao.registrarGravadaComQuadro('Resolução', []);
  }

  beforeEach(() => {
    prepararReleitura();
    prepararServicos();
    prepararPersistencia();
    prepararPassos();
  });

  async function abrirJanela(): Promise<Promise<void>[]> {
    conducao.pedirConfirmacao(RESUMO);
    const gravando = conducao.confirmarGravacao();
    liberarGravacao();
    await vi.waitFor(() => expect(reler).toHaveBeenCalled());
    expect(store.salvando()).toBe(false);
    expect(store.classificacao.motivoDaReleitura()).not.toBeNull();
    return [gravando];
  }

  it('a janela entre a classificação e os critérios não deixa cancelar a gravação', async () => {
    const [gravando] = await abrirJanela();
    conducao.cancelarGravacao();
    const pendente = conducao.confirmacaoPendente();
    liberarReleitura();
    await gravando;
    expect(pendente).not.toBeNull();
  });

  it('um segundo confirmar na janela não reinicia a gravação', async () => {
    const [gravando] = await abrirJanela();
    const segunda = conducao.confirmarGravacao();
    liberarReleitura();
    await Promise.all([gravando, segunda]);
    expect(persistir).toHaveBeenCalledOnce();
  });

  it('terminada a gravação a confirmação é descartada', async () => {
    const [gravando] = await abrirJanela();
    liberarReleitura();
    await gravando;
    expect(conducao.confirmacaoPendente()).toBeNull();
    expect(gravarAposAClassificacao).toHaveBeenCalledOnce();
  });
  it('o sinal fica ligado durante toda a gravação confirmada e desliga ao fim, por sucesso e por recusa', async () => {
    const [gravando] = await abrirJanela();
    expect(conducao.gravacaoConfirmadaEmCurso()).toBe(true);
    liberarReleitura();
    await gravando;
    expect(conducao.gravacaoConfirmadaEmCurso()).toBe(false);
    store.goTo(0);
    persistir.mockResolvedValueOnce({ valid: false, messages: ['Recusada.'] });
    conducao.pedirConfirmacao(RESUMO);
    await conducao.confirmarGravacao();
    expect(conducao.gravacaoConfirmadaEmCurso()).toBe(false);
    expect(conducao.confirmacaoPendente()).toBeNull();
  });
});
