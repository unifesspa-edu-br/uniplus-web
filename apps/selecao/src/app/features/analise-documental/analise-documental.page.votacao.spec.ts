import type { HttpTestingController } from '@angular/common/http/testing';
import {
  ModoDeDeliberacao,
  SituacaoDoCadastroCodigo,
  SituacaoDaVotacaoCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BANCA,
  URL_DA_BANCA,
  abrir,
  abrirCom,
  assentar,
  botoes,
  cadastro,
  clicar,
  montar,
  pedidoDaLista,
  pedidoDoResumo,
  resumo,
  texto,
  type Fixture,
} from './analise-documental.testing';
import { TRABALHO_DA_BANCA, VOTACAO_DA_BANCA } from './trabalho-da-banca';

const FALTA_UM_VOTO = cadastro({
  situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
  votacao: {
    situacao: { codigo: SituacaoDaVotacaoCodigo.ABERTA, rotulo: 'Aberta' },
    faltam: 1,
    euVotei: true,
  },
});
const AGUARDA_PARECER = cadastro({
  avaliacaoId: 'a2',
  situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
  votacao: {
    situacao: {
      codigo: SituacaoDaVotacaoCodigo.AGUARDA_PARECER,
      rotulo: 'Aguarda o parecer final',
    },
    faltam: 0,
    euVotei: false,
  },
});

function opcoes(fixture: Fixture): string[] {
  const todas = (fixture.nativeElement as HTMLElement).querySelectorAll('option');
  return Array.from(todas, (opcao) => opcao.textContent?.trim() ?? '');
}

describe('AnaliseDocumentalPage — banca que decide por votação', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    http = montar({ ...BANCA, modoDeDeliberacao: ModoDeDeliberacao.COLEGIADA_COM_VOTACAO }, [
      { provide: TRABALHO_DA_BANCA, useValue: VOTACAO_DA_BANCA },
    ]).http;
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('diz a situação da votação de cada cadastro', async () => {
    const fixture = await abrirCom(http, [FALTA_UM_VOTO, AGUARDA_PARECER]);

    expect(texto(fixture)).toContain('Falta 1 voto. Você já votou.');
    expect(texto(fixture)).toContain('Aguarda o parecer final');
  });

  it('não mostra regras de assunção, botão de assumir nem filtros de quem assume', async () => {
    const fixture = await abrirCom(http, [FALTA_UM_VOTO]);

    expect((fixture.nativeElement as HTMLElement).querySelector('sel-regras-da-banca')).toBeNull();
    expect(botoes(fixture, 'Assumir')).toHaveLength(0);
    expect(texto(fixture)).not.toContain('Não há cadastro disponível');
    expect(opcoes(fixture)).toContain('Concluído');
    expect(opcoes(fixture)).not.toContain('Disponível');
    expect(opcoes(fixture)).not.toContain('Só os meus');
  });

  it('todo integrante abre qualquer cadastro, na tela da votação', async () => {
    const fixture = await abrirCom(http, [FALTA_UM_VOTO, AGUARDA_PARECER]);
    const elemento = fixture.nativeElement as HTMLElement;

    expect(elemento.querySelector('a[href*="/votacao/a1"]')).not.toBeNull();
    expect(elemento.querySelector('a[href*="/votacao/a2"]')).not.toBeNull();
  });

  it('a busca por nome ou número traz a situação da votação e leva à tela da votação', async () => {
    const fixture = await abrirCom(http, []);
    const elemento = fixture.nativeElement as HTMLElement;
    const campo = elemento.querySelector('input[type="search"]') as HTMLInputElement;
    campo.value = 'ibiapina';
    campo.dispatchEvent(new Event('input'));

    await clicar(fixture, 'Buscar');
    http.expectOne(`${URL_DA_BANCA}/avaliacoes/busca`).flush({
      itens: [AGUARDA_PARECER],
      haMais: false,
    });
    await assentar(fixture);

    expect(texto(fixture)).toContain('Aguarda o parecer final');
    expect(elemento.querySelector('a[href*="/votacao/a2"]')).not.toBeNull();
  });

  it('não mostra a seção de reexame nem pede reexames à API', async () => {
    const fixture = await abrir();
    pedidoDaLista(http).flush([FALTA_UM_VOTO]);
    pedidoDoResumo(http).flush(resumo());
    await assentar(fixture);

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('sel-reexames-da-banca'),
    ).toBeNull();
    expect(texto(fixture)).not.toContain('Reexame de recurso');
    http.expectNone((req) => req.url.endsWith('/reexames-de-recurso'));
  });
});
