import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import type { ReferenciaAoSuporte } from '@uniplus/shared-core/http';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PassoDoWizard } from '../wizard/passo-do-wizard';
import type { ValidacaoDoPasso } from '../wizard/processo-seletivo.models';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { GravacaoDoProcesso } from '../wizard/shared/gravacao/gravacao-do-processo';
import { ReleituraDoSnapshot } from '../wizard/shared/releitura-do-snapshot.service';
import { ConducaoDoWizard } from './conducao-do-wizard.service';
import { FocoDoEditor } from './foco-do-editor.service';

const RESOLUCAO = 'Resolução nº 966/2026/Consepe';
const REFERENCIA: ReferenciaAoSuporte = {
  origem: 'servidor',
  codigoDoErro: 'uniplus.selecao.exemplo',
  identificadorDoPedido: '0af7651916cd43dd8448eb211c80319c',
};

describe('ConducaoDoWizard', () => {
  let conducao: ConducaoDoWizard;
  let store: ProcessoSeletivoStore;

  const passoComum: PassoDoWizard = { validar: () => ({ valid: true }) };
  const gravarAposAClassificacao = vi.fn(async () => ({ valid: true }));
  const passoDoDesempate: PassoDoWizard = { ...passoComum, gravarAposAClassificacao };

  beforeEach(() => {
    gravarAposAClassificacao.mockClear();
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        ConducaoDoWizard,
        GravacaoDoProcesso,
        { provide: ReleituraDoSnapshot, useValue: { reler: vi.fn(async () => 'lida' as const) } },
        {
          provide: FocoDoEditor,
          useValue: {
            revelarErro: vi.fn(),
            revelarRecusaDaGravacao: vi.fn(),
            focarNovaTentativaDaLeitura: vi.fn(),
          },
        },
        { provide: PermissoesService, useValue: { tem: () => true } },
      ],
    });
    store = TestBed.inject(ProcessoSeletivoStore);
    conducao = TestBed.inject(ConducaoDoWizard);
    conducao.conectar(signal([passoComum, passoDoDesempate, passoComum]));
  });

  it('restaura o foco quando a gravação confirmada falha sem mostrar recusa', async () => {
    conducao.conectar(
      signal([
        {
          validar: () => ({ valid: true }),
          persistir: async () => ({ valid: false, messages: [] }),
        },
      ]),
    );
    conducao.pedirConfirmacao({} as never);
    conducao.restaurarFocoAoFechar.set(false);

    await conducao.confirmarGravacao();

    expect(conducao.restaurarFocoAoFechar()).toBe(true);
  });

  it('leva a recusa da gravação à caixa enquanto o erro e o passo permanecem', async () => {
    const foco = TestBed.inject(FocoDoEditor);
    await conducao.gravarEAvancar({
      validar: () => ({ valid: true }),
      persistir: async () => ({ valid: false, messages: ['Recusada.'] }),
    });
    expect(foco.revelarRecusaDaGravacao).toHaveBeenCalledOnce();
    expect(foco.revelarErro).not.toHaveBeenCalled();
    const valida = vi.mocked(foco.revelarRecusaDaGravacao).mock.calls[0][0];
    expect(valida()).toBe(true);
    store.definirErroDoPasso(null);
    expect(valida()).toBe(false);
  });

  it('não leva o foco à recusa após a troca de passo', async () => {
    const foco = TestBed.inject(FocoDoEditor);
    await conducao.gravarEAvancar({
      validar: () => ({ valid: true }),
      persistir: async () => ({ valid: false, messages: ['Recusada.'] }),
    });
    const valida = vi.mocked(foco.revelarRecusaDaGravacao).mock.calls[0][0];
    store.goTo(1);
    expect(valida()).toBe(false);
  });

  it('não leva o foco à recusa após mudar a geração', async () => {
    const foco = TestBed.inject(FocoDoEditor);
    await conducao.gravarEAvancar({
      validar: () => ({ valid: true }),
      persistir: async () => ({ valid: false, messages: ['Recusada.'] }),
    });
    const valida = vi.mocked(foco.revelarRecusaDaGravacao).mock.calls[0][0];
    store.geracao.update((geracao) => geracao + 1);
    expect(valida()).toBe(false);
  });

  it('não move o foco quando a resposta foi descartada', async () => {
    const foco = TestBed.inject(FocoDoEditor);
    await conducao.gravarEAvancar({
      validar: () => ({ valid: true }),
      persistir: async () => ({ valid: false, messages: [] }),
    });
    expect(foco.revelarRecusaDaGravacao).not.toHaveBeenCalled();
    expect(foco.revelarErro).not.toHaveBeenCalled();
  });

  it('a recusa de uma ação do próprio passo enche a caixa e pede o foco', () => {
    const foco = TestBed.inject(FocoDoEditor);

    conducao.mostrarRecusaDoPasso({
      valid: false,
      messages: ['Recusada.', 'Outra recusa.'],
      referenciaAoSuporte: REFERENCIA,
    });

    expect(store.erroDoPasso()).toEqual({
      mensagens: ['Recusada.', 'Outra recusa.'],
      referencias: [{ passo: conducao.rotuloDoPasso(0), referencia: REFERENCIA }],
    });
    expect(foco.revelarRecusaDaGravacao).toHaveBeenCalledOnce();
  });

  it('a recusa sem mensagem de uma ação do passo não mexe na caixa nem no foco', () => {
    const anterior = { mensagens: ['Anterior.'], referencias: [] };
    store.definirErroDoPasso(anterior);

    conducao.mostrarRecusaDoPasso({ valid: false, messages: [] });

    expect(store.erroDoPasso()).toBe(anterior);
    expect(TestBed.inject(FocoDoEditor).revelarRecusaDaGravacao).not.toHaveBeenCalled();
  });

  it('leva a validação local ao campo inválido', async () => {
    const foco = TestBed.inject(FocoDoEditor);
    conducao.conectar(
      signal([{ validar: () => ({ valid: false, messages: ['Falta preencher.'] }) }]),
    );
    await conducao.avancar();
    expect(foco.revelarErro).toHaveBeenCalledOnce();
    expect(foco.revelarRecusaDaGravacao).not.toHaveBeenCalled();
  });

  it('leva a recusa do desempate à caixa do passo correspondente', async () => {
    const foco = TestBed.inject(FocoDoEditor);
    vi.spyOn(conducao, 'gravarDesempatePendente').mockResolvedValue({
      indice: 1,
      mensagens: ['Recusada.'],
    });
    await conducao.gravarEAvancar({
      validar: () => ({ valid: true }),
      persistir: async () => ({ valid: true }),
    });
    expect(store.passoAtual()).toBe(1);
    expect(foco.revelarRecusaDaGravacao).toHaveBeenCalledOnce();
    expect(foco.revelarErro).not.toHaveBeenCalled();
  });

  it('deixa a caixa como destino após recusa de gravação confirmada', async () => {
    conducao.conectar(
      signal([
        {
          validar: () => ({ valid: true }),
          persistir: async () => ({ valid: false, messages: ['Recusada.'] }),
        },
      ]),
    );
    conducao.pedirConfirmacao({} as never);
    await conducao.confirmarGravacao();
    expect(conducao.restaurarFocoAoFechar()).toBe(false);
  });

  it('não restaura o foco após gravação confirmada com sucesso', async () => {
    conducao.pedirConfirmacao({} as never);
    await conducao.confirmarGravacao();
    expect(conducao.restaurarFocoAoFechar()).toBe(false);
  });

  it('restaura o foco ao cancelar a confirmação', () => {
    conducao.pedirConfirmacao({} as never);
    conducao.cancelarGravacao();
    expect(conducao.restaurarFocoAoFechar()).toBe(true);
  });

  it('restaura o foco e procura a nova tentativa após falha de leitura', async () => {
    const foco = TestBed.inject(FocoDoEditor);
    conducao.conectar(
      signal([
        {
          validar: () => ({ valid: true }),
          persistir: async () => {
            store.falhaDeLeitura.set({ motivo: 'falhaTemporaria', mensagem: 'Falha temporária' });
            return { valid: false, messages: [] };
          },
        },
      ]),
    );
    conducao.pedirConfirmacao({} as never);
    await conducao.confirmarGravacao();
    expect(conducao.restaurarFocoAoFechar()).toBe(true);
    expect(foco.focarNovaTentativaDaLeitura).toHaveBeenCalledOnce();
  });

  it('acha o passo que grava após a classificação sem conhecer o componente', () => {
    expect(conducao.indiceDoPassoPosClassificacao()).toBe(1);
  });

  it('não acha passo nenhum quando nenhum grava após a classificação', () => {
    conducao.conectar(signal([passoComum, passoComum]));

    expect(conducao.indiceDoPassoPosClassificacao()).toBe(-1);
  });

  it('grava os critérios adiados pelo passo achado quando a classificação já congelou o quadro', async () => {
    store.classificacao.desempatePendenteDeGravacao.set(true);
    store.classificacao.registrarLida({
      resolucaoPesoAreaEnem: RESOLUCAO,
      quadroPesoAreaEnem: [
        {
          grupoAreaEnem: { codigo: 'G', rotulo: 'Grupo' },
          baseLegal: 'Anexo I',
          areas: [{ codigo: 'REDACAO', rotulo: 'Redação', peso: 2, corte: null }],
        },
      ],
    } as unknown as ProcessoSeletivoDto['classificacao']);

    const recusa = await conducao.gravarDesempatePendente();

    expect(recusa).toBeNull();
    expect(gravarAposAClassificacao).toHaveBeenCalledOnce();
  });

  describe('referência ao suporte da recusa do passo', () => {
    const passoQueGrava = (resultado: ValidacaoDoPasso): PassoDoWizard => ({
      validar: () => ({ valid: true }),
      persistir: async () => resultado,
    });

    beforeEach(() => store.goTo(3));

    it('a recusa do servidor mostra a referência com o passo onde ela aconteceu', async () => {
      const recusa = { valid: false, messages: ['Recusada.'], referenciaAoSuporte: REFERENCIA };

      await conducao.gravarEAvancar(passoQueGrava(recusa));

      expect(store.erroDoPasso()).toEqual({
        mensagens: ['Recusada.'],
        referencias: [{ passo: 'Passo 4 — Vagas', referencia: REFERENCIA }],
      });
    });

    it('a recusa sem referência não mostra referência nenhuma', async () => {
      await conducao.gravarEAvancar(passoQueGrava({ valid: false, messages: ['Recusada.'] }));

      expect(store.erroDoPasso()).toEqual({ mensagens: ['Recusada.'], referencias: [] });
    });

    it('a falha ao concluir no próprio navegador não inventa referência', async () => {
      const passo = { ...passoComum, persistir: () => Promise.reject(new Error('falhou')) };

      await conducao.gravarEAvancar(passo);

      expect(store.erroDoPasso()?.referencias).toEqual([]);
    });

    it('a resposta descartada, sem mensagens, não mostra erro nem referência', async () => {
      const descartada = { valid: false, messages: [], referenciaAoSuporte: REFERENCIA };

      await conducao.gravarEAvancar(passoQueGrava(descartada));

      expect(store.erroDoPasso()).toBeNull();
    });

    it('a validação local do passo não mostra referência', async () => {
      const invalido = { validar: () => ({ valid: false, messages: ['Falta preencher.'] }) };
      conducao.conectar(signal([passoComum, passoComum, passoComum, invalido]));

      await conducao.avancar();

      expect(store.erroDoPasso()).toEqual({ mensagens: ['Falta preencher.'], referencias: [] });
    });

    it('a gravação que dá certo limpa a mensagem e a referência juntas', async () => {
      const recusa = { valid: false, messages: ['Recusada.'], referenciaAoSuporte: REFERENCIA };
      await conducao.gravarEAvancar(passoQueGrava(recusa));

      await conducao.gravarEAvancar(passoQueGrava({ valid: true }));

      expect(store.erroDoPasso()).toBeNull();
    });
  });
});
