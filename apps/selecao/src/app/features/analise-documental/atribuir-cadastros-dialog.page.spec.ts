import type { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  abrirCom,
  assentar,
  clicar,
  montar,
  motivoDo,
  recusar,
  type Fixture,
} from './analise-documental.testing';
import {
  abrirDialogo,
  botaoDeConfirmar,
  cadastros,
  campoDaJustificativa,
  campoDaPessoa,
  confirmar,
  dialogo,
  marcar,
  pedidoDasPessoas,
  preencher,
  resumoDeQuemConduz,
  textoDoDialogo,
} from './atribuicao.testing';

describe('AnaliseDocumentalPage — diálogo de atribuição', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    http = montar().http;
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  async function comDoisMarcados(): Promise<Fixture> {
    const fixture = await abrirCom(http, cadastros(3), resumoDeQuemConduz());
    await marcar(fixture, 0, 2);
    return fixture;
  }

  const opcoes = (fixture: Fixture): string[] =>
    Array.from(campoDaPessoa(fixture).options, (opcao) => opcao.textContent?.trim() ?? '');

  it('lista o que vai ser atribuído e as pessoas com quantos cadastros têm', async () => {
    const fixture = await comDoisMarcados();
    await abrirDialogo(fixture, http);

    const itens = dialogo(fixture)?.querySelectorAll('li') ?? [];
    expect(Array.from(itens, (item) => item.textContent?.trim())).toEqual([
      'Inscrição 2027000001, Pessoa Candidata 1: Ampla concorrência, chamada 1',
      'Inscrição 2027000003, Pessoa Candidata 3: Ampla concorrência, chamada 1',
    ]);
    expect(opcoes(fixture)).toEqual([
      'Escolha a pessoa',
      'Pessoa Exemplo — 2 cadastros em análise',
      'Pessoa sem nome informado — nenhum cadastro em análise',
    ]);
  });

  it('distingue pessoas com o mesmo nome, na mesma ordem a cada leitura', async () => {
    const fixture = await comDoisMarcados();
    await abrirDialogo(fixture, http, [
      { designacaoId: 'd4', nome: null, emAnalise: 1 },
      { designacaoId: 'd2', nome: 'Pessoa Exemplo', emAnalise: 1 },
      { designacaoId: 'd3', nome: null, emAnalise: 1 },
      { designacaoId: 'd1', nome: 'Pessoa Exemplo', emAnalise: 1 },
    ]);

    expect(opcoes(fixture).slice(1)).toEqual([
      'Pessoa Exemplo (1 de 2) — 1 cadastro em análise',
      'Pessoa Exemplo (2 de 2) — 1 cadastro em análise',
      'Pessoa sem nome informado (1 de 2) — 1 cadastro em análise',
      'Pessoa sem nome informado (2 de 2) — 1 cadastro em análise',
    ]);
    expect(Array.from(campoDaPessoa(fixture).options, (opcao) => opcao.value).slice(1)).toEqual([
      'd1',
      'd2',
      'd3',
      'd4',
    ]);
  });

  async function conferirEnvioImpedido(fixture: Fixture, motivo: string): Promise<void> {
    expect(botaoDeConfirmar(fixture).getAttribute('aria-disabled')).toBe('true');
    expect(motivoDo(botaoDeConfirmar(fixture))).toContain(motivo);
    await confirmar(fixture);
    http.expectNone((req) => req.method === 'POST');
  }

  it('em banca sem ninguém em exercício, explica e não envia', async () => {
    const fixture = await comDoisMarcados();
    await abrirDialogo(fixture, http, []);

    await conferirEnvioImpedido(fixture, 'Ninguém em exercício nesta banca');
  });

  it('na falha ao ler as pessoas, explica, não envia e permite tentar de novo', async () => {
    const fixture = await comDoisMarcados();
    await clicar(fixture, 'Atribuir ou redistribuir');
    recusar(pedidoDasPessoas(http), 500, {});
    await assentar(fixture);
    await conferirEnvioImpedido(fixture, 'Não foi possível carregar as pessoas da banca');

    await clicar(fixture, 'Tentar novamente');
    pedidoDasPessoas(http).flush([{ designacaoId: 'd1', nome: 'Pessoa Exemplo', emAnalise: 0 }]);
    await assentar(fixture);

    expect(opcoes(fixture)).toContain('Pessoa Exemplo — nenhum cadastro em análise');
    expect(botaoDeConfirmar(fixture).hasAttribute('aria-disabled')).toBe(false);
  });

  it('exige a pessoa e a justificativa, e leva o foco ao campo que falta', async () => {
    const fixture = await comDoisMarcados();
    await abrirDialogo(fixture, http);
    await preencher(fixture, '', '   ');

    await confirmar(fixture);

    expect(textoDoDialogo(fixture)).toContain('Escolha a pessoa que vai analisar.');
    expect(textoDoDialogo(fixture)).toContain('Escreva a justificativa.');
    expect(document.activeElement).toBe(campoDaPessoa(fixture));
    http.expectNone((req) => req.method === 'POST');
  });

  it('conta os caracteres e recusa a justificativa com mais de 500', async () => {
    const fixture = await comDoisMarcados();
    await abrirDialogo(fixture, http);
    await preencher(fixture, 'd1', 'a'.repeat(501));

    expect(textoDoDialogo(fixture)).toContain('501 de 500 caracteres');
    expect(textoDoDialogo(fixture)).toContain('no máximo 500 caracteres');
    await confirmar(fixture);
    http.expectNone((req) => req.method === 'POST');
  });

  it('ao cancelar e abrir de novo, o preenchimento começa vazio e as pessoas são relidas', async () => {
    const fixture = await comDoisMarcados();
    await abrirDialogo(fixture, http);
    await preencher(fixture, 'd1', 'Motivo');
    await clicar(fixture, 'Cancelar');
    expect(dialogo(fixture)?.open).toBe(false);

    await abrirDialogo(fixture, http);

    expect(campoDaPessoa(fixture).value).toBe('');
    expect(campoDaJustificativa(fixture).value).toBe('');
  });
});
