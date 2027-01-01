import { By } from '@angular/platform-browser';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ParecerNaTela, cadastroAberto } from '../parecer/parecer.testing';
import { TelaDaPreAnalise, cadastroEmPreAnalise } from '../pre-analise/pre-analise.testing';
import { ARQUIVO, LOCAL, item } from './cadastro.testing';
import { CadastroAbertoComponent } from './cadastro-aberto.component';
import { LeituraDoCadastro } from './leitura-do-cadastro';
import { SituacaoDaEntregaCodigo } from '@uniplus/shared-data/selecao';

const AVISO = 'Os arquivos deste documento mudaram desde que você abriu o cadastro.';
const anterior = item({ arquivos: [ARQUIVO] });
const novo = item({ arquivos: [{ ...ARQUIVO, arquivoId: 'q2' }] });

describe.each(['parecer', 'pré-análise'] as const)('arquivos alterados no %s', (tipo) => {
  let tela: ParecerNaTela | TelaDaPreAnalise;
  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  it('conserva o texto e mostra o aviso após a troca', async () => {
    ligarRelogioControlado();
    tela = tipo === 'parecer' ? new ParecerNaTela() : new TelaDaPreAnalise();
    const cadastro = tipo === 'parecer' ? cadastroAberto : cadastroEmPreAnalise;
    await tela.abrir(cadastro({ itens: [anterior] }));
    if (tela instanceof ParecerNaTela) await tela.naoAceitar('Comprovante de renda', 'Confira.');
    else {
      await tela.clicar('Escrever parecer preliminar');
      await tela.escrever(tela.um('sel-parecer-preliminar textarea'), 'Confira.');
    }
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastro({ itens: [novo] }));
    expect(tela.um<HTMLTextAreaElement>('textarea').value).toBe('Confira.');
    expect(tela.documento('Comprovante de renda').textContent).toContain(AVISO);
  });

  it('não mostra aviso sem troca e limpa ao abrir outro cadastro', async () => {
    ligarRelogioControlado();
    tela = tipo === 'parecer' ? new ParecerNaTela() : new TelaDaPreAnalise();
    const cadastro = tipo === 'parecer' ? cadastroAberto : cadastroEmPreAnalise;
    await tela.abrir(cadastro({ itens: [anterior] }));
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastro({ itens: [anterior] }));
    expect(tela.texto()).not.toContain(AVISO);
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastro({ itens: [novo] }));
    const aberto = tela.fixture.debugElement.query(By.directive(CadastroAbertoComponent));
    const leitura = aberto.injector.get(LeituraDoCadastro);
    leitura.abrir({ local: LOCAL, avaliacaoId: 'a2' });
    await tela.assentar();
    tela.http
      .expectOne((req) => req.url.endsWith('/avaliacoes/a2'))
      .flush(cadastro({ avaliacaoId: 'a2', itens: [anterior] }));
    await tela.assentar();
    expect(leitura.documentosComArquivosAlterados().size).toBe(0);
    expect(tela.texto()).not.toContain(AVISO);
  });

  it('não compara arquivos quando uma das leituras não permite acesso', async () => {
    ligarRelogioControlado();
    tela = tipo === 'parecer' ? new ParecerNaTela() : new TelaDaPreAnalise();
    const cadastro = tipo === 'parecer' ? cadastroAberto : cadastroEmPreAnalise;
    const semAcesso = item({
      situacao: { codigo: SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO, rotulo: 'Sem acesso' },
      arquivos: [],
    });
    await tela.abrir(cadastro({ itens: [anterior] }));
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastro({ itens: [semAcesso] }));
    expect(tela.texto()).not.toContain(AVISO);
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastro({ itens: [novo] }));
    expect(tela.texto()).not.toContain(AVISO);
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastro({ itens: [anterior] }));
    expect(tela.texto()).toContain(AVISO);
  });

  it('avisa quando um documento sem item recebe arquivo', async () => {
    ligarRelogioControlado();
    tela = tipo === 'parecer' ? new ParecerNaTela() : new TelaDaPreAnalise();
    const cadastro = tipo === 'parecer' ? cadastroAberto : cadastroEmPreAnalise;
    await tela.abrir(cadastro({ itens: [item({ itemId: null, arquivos: [] })] }));
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastro({ itens: [anterior] }));
    expect(tela.documento('Comprovante de renda').textContent).toContain(AVISO);
  });

  it('não compara o documento sem acesso quando ele recebe um item', async () => {
    ligarRelogioControlado();
    tela = tipo === 'parecer' ? new ParecerNaTela() : new TelaDaPreAnalise();
    const cadastro = tipo === 'parecer' ? cadastroAberto : cadastroEmPreAnalise;
    const semItem = item({ itemId: null, arquivos: [] });
    const semAcesso = item({
      itemId: null,
      situacao: { codigo: SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO, rotulo: 'Sem acesso' },
      arquivos: [],
    });
    await tela.abrir(cadastro({ itens: [semItem] }));
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastro({ itens: [semAcesso] }));
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastro({ itens: [anterior] }));
    expect(tela.texto()).not.toContain(AVISO);
  });
});
