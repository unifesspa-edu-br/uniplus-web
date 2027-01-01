import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { CadastroDaBancaPage } from './cadastro-da-banca.page';
import { TelaDoCadastro, cadastroAberto } from './cadastro.testing';

const ROTA = convertToParamMap({
  id: 'p',
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  avaliacaoId: 'a1',
});

describe('página do cadastro', () => {
  let tela: TelaDoCadastro<CadastroDaBancaPage>;

  afterEach(() => tela.desmontar());

  it('lê o cadastro do endereço, com o título e a volta à lista da banca', async () => {
    tela = new TelaDoCadastro(CadastroDaBancaPage, cadastroAberto, [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
    ]);

    await tela.abrir();

    expect(tela.um('h1').textContent?.trim()).toBe('Cadastro para análise');
    expect(tela.um('a').getAttribute('href')).toBe(
      '/processo-seletivo/p/fases/f/etapas/e/bancas/b/analise-documental',
    );
    expect(tela.texto()).toContain('Ampla concorrência');
  });

  it('abre o cadastro em que a consulta não traz nome, CPF, fotos nem laudos', async () => {
    const semDadosDaPessoa = () =>
      cadastroAberto({ dadosDeclarados: [], itens: [], enviadoEm: undefined });
    tela = new TelaDoCadastro(CadastroDaBancaPage, semDadosDaPessoa, [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
    ]);

    await tela.abrir();

    expect(tela.texto()).toContain('Ampla concorrência');
    expect(tela.texto()).toContain('A pessoa convocada não enviou documentos.');
    expect(tela.todos('article')).toHaveLength(0);
    expect(tela.texto()).not.toMatch(/CPF|undefined|null/);
  });

  it.each([
    [{}, 'Pessoa Candidata 1'],
    [{ nome: undefined }, 'nome não disponível'],
    [{ nome: null }, 'nome não disponível'],
  ])('mostra no topo o número da inscrição e o nome: %o', async (parcial, nome) => {
    tela = new TelaDoCadastro(CadastroDaBancaPage, () => cadastroAberto(parcial), [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
    ]);

    await tela.abrir();

    expect(tela.texto()).toContain('2027000001');
    expect(tela.texto()).toContain(nome);
  });

  it('sem o número da chamada na resposta, diz que ele não foi informado', async () => {
    tela = new TelaDoCadastro(CadastroDaBancaPage, cadastroAberto, [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
    ]);

    await tela.abrirComCorpo({ ...cadastroAberto(), chamada: { id: 'c1' } });

    expect(tela.texto()).toContain('Não informada');
    expect(tela.texto()).not.toContain('undefined');
  });

  it('trata como ausente a lista de documentos ou de dados que vem nula', async () => {
    const nulos = () =>
      cadastroAberto({ itens: null as unknown as [], dadosDeclarados: null as unknown as [] });
    const vazios = () => cadastroAberto({ itens: undefined, dadosDeclarados: undefined });
    const abrirCadastro = async (resposta: typeof nulos) => {
      tela = new TelaDoCadastro(CadastroDaBancaPage, resposta, [
        { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
      ]);
      await tela.abrir();
      return tela.texto();
    };

    const esperado = await abrirCadastro(vazios);
    tela.desmontar();
    TestBed.resetTestingModule();

    expect(await abrirCadastro(nulos)).toBe(esperado);
  });

  it('mostra as seções de mesmo código que vêm de formulários diferentes', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    onTestFinished(() => avisos.mockRestore());
    const secao = (formularioCodigo: string, titulo: string) => ({
      formularioCodigo,
      codigo: 'FAMILIA',
      titulo,
      itens: [],
      grupos: [
        {
          codigo: 'G',
          rotulo: 'Pessoas',
          ocorrencias: [{ id: 'm', titulo: 'Integrante 1', itens: [] }],
        },
      ],
    });
    const comDuas = () =>
      cadastroAberto({
        dadosDeclarados: [secao('F1', 'Família na inscrição'), secao('F2', 'Família na matrícula')],
      });
    tela = new TelaDoCadastro(CadastroDaBancaPage, comDuas, [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
    ]);

    await tela.abrir();

    expect(tela.texto()).toContain('Família na inscrição');
    expect(tela.texto()).toContain('Família na matrícula');
    expect(avisos.mock.calls.join()).not.toContain('NG0955');
  });

  it('mostra o que o sistema calculou à parte do que a pessoa declarou', async () => {
    const calculado = (
      dadoCodigo: string,
      rotulo: string,
      codigo: FormaDoValorDoItemCodigo,
      valor: unknown,
    ) => ({
      dadoCodigo,
      rotulo,
      descricao: rotulo,
      tipo: { codigo, rotulo: codigo },
      componente: { codigo: ExibicaoDoValorDoItemCodigo.PADRAO, rotulo: 'Padrão' },
      semAcesso: false,
      valor,
    });
    const comCalculados = () =>
      cadastroAberto({
        dadosCalculados: [
          {
            itens: [
              calculado('IDADE', 'Idade no dia do envio', FormaDoValorDoItemCodigo.NUMERO, '17'),
            ],
          },
          {
            pessoa: { grupoCodigo: 'MEMBROS', ocorrenciaId: 'm-1', rotulo: 'Integrante 1' },
            itens: [
              calculado('MAIOR', 'É maior de idade', FormaDoValorDoItemCodigo.SIM_OU_NAO, true),
            ],
          },
        ],
      });
    tela = new TelaDoCadastro(CadastroDaBancaPage, comCalculados, [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
    ]);

    await tela.abrir();

    const texto = tela.texto();
    expect(texto).toContain('Calculados pelo sistema');
    expect(texto).toMatch(/Pessoa candidata\s*Idade no dia do envio\s*17/);
    expect(texto).toMatch(/Integrante 1\s*É maior de idade\s*Sim/);
  });

  it('sem valor calculado, não abre a seção', async () => {
    tela = new TelaDoCadastro(CadastroDaBancaPage, () => cadastroAberto({ dadosCalculados: [] }), [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
    ]);

    await tela.abrir();

    expect(tela.texto()).not.toContain('Calculados pelo sistema');
  });
});
