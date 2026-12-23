import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { TestRequest } from '@angular/common/http/testing';
import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CadastroAbertoComponent } from './cadastro-aberto.component';
import { LOCAL, TelaDoCadastro, URL_DO_CADASTRO, cadastroAberto } from './cadastro.testing';
import { ConferenciaComGravacaoComponent } from './conferencia-com-gravacao.component';
import { ESPERA_PARA_JUNTAR_MARCACOES_EM_MS, GravacaoDasMarcacoes } from './gravacao-das-marcacoes';
import { LeituraDoCadastro } from './leitura-do-cadastro';
import { ligarAsMarcacoesALeitura } from './ligacao-das-marcacoes';

const URL_DAS_MARCACOES = `${URL_DO_CADASTRO}/marcacoes`;

@Component({
  selector: 'sel-trabalho-de-teste',
  standalone: true,
  imports: [ConferenciaComGravacaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (leitura.cadastro(); as cadastro) {
      @for (id of [cadastro.avaliacaoId]; track id) {
        <sel-conferencia-com-gravacao [itens]="cadastro.itensDeConferencia" />
      }
    }
  `,
})
class TrabalhoDeTesteComponent {
  protected readonly leitura = inject(LeituraDoCadastro);

  constructor() {
    ligarAsMarcacoesALeitura(inject(GravacaoDasMarcacoes), this.leitura);
  }
}

@Component({
  selector: 'sel-pagina-de-teste',
  standalone: true,
  imports: [CadastroAbertoComponent, TrabalhoDeTesteComponent],
  providers: [GravacaoDasMarcacoes],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sel-cadastro-aberto [local]="local" [avaliacaoId]="avaliacaoId()">
      <sel-trabalho-de-teste />
    </sel-cadastro-aberto>
  `,
})
class PaginaDeTesteComponent {
  readonly avaliacaoId = input('a1');
  protected readonly local = LOCAL;
}

const ITENS = [
  { chave: 'c1', texto: 'Item um' },
  { chave: 'c2', texto: 'Item dois' },
  { chave: 'c3', texto: 'Item três' },
];

function comItens(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  return cadastroAberto({ itensDeConferencia: ITENS, ...parcial });
}

describe('gravação das marcações', () => {
  let tela: TelaDoCadastro<PaginaDeTesteComponent>;

  beforeEach(() => {
    ligarRelogioControlado();
    tela = new TelaDoCadastro(PaginaDeTesteComponent, comItens);
  });

  afterEach(() => {
    tela.desmontar();
    vi.useRealTimers();
  });

  const gravacao = () => tela.fixture.debugElement.injector.get(GravacaoDasMarcacoes);
  const grupo = (indice: number) => tela.todos<HTMLFieldSetElement>('fieldset')[indice];
  const opcao = (indice: number, qual: number) => grupo(indice).querySelectorAll('input')[qual];

  async function marcar(indice: number, qual = 0): Promise<void> {
    opcao(indice, qual).click();
    await tela.assentar();
  }

  async function aguardarOEnvio(): Promise<void> {
    await passarOTempo(ESPERA_PARA_JUNTAR_MARCACOES_EM_MS);
    await tela.assentar();
  }

  const envio = () => tela.http.expectOne(URL_DAS_MARCACOES);
  const semEnvio = () => tela.http.expectNone(URL_DAS_MARCACOES);

  async function gravado(pedido: TestRequest, versao = 'v1'): Promise<void> {
    pedido.flush({
      versaoDasMarcacoes: versao,
      gravadoEm: '2027-02-01T12:00:00Z',
      itensSemMarcacao: [],
    });
    await tela.assentar();
  }

  it('junta os cliques em um só envio, com o que mudou e a versão do cadastro', async () => {
    await tela.abrir();

    await marcar(0);
    await marcar(1, 1);
    semEnvio();
    await aguardarOEnvio();

    const pedido = envio();
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    expect(pedido.request.body).toEqual({
      marcacoes: [
        { chave: 'c1', resposta: 'ATENDIDO' },
        { chave: 'c2', resposta: 'NAO_ATENDIDO' },
      ],
    });
    await gravado(pedido);
    expect(grupo(0).textContent).toContain('Gravada.');
    expect(gravacao().pendente()).toBe(false);
  });

  it('nunca tem dois envios em curso e o seguinte leva a versão devolvida', async () => {
    await tela.abrir(
      comItens({ rascunhoDaConferencia: { versaoDasMarcacoes: 'v0', gravadoEm: 'x' } }),
    );
    await marcar(0);
    await aguardarOEnvio();
    const primeiro = envio();
    expect(primeiro.request.body.versaoDasMarcacoes).toBe('v0');

    await marcar(1);
    await aguardarOEnvio();
    semEnvio();
    await gravado(primeiro, 'v1');
    await aguardarOEnvio();

    const segundo = envio();
    expect(segundo.request.body).toEqual({
      versaoDasMarcacoes: 'v1',
      marcacoes: [{ chave: 'c2', resposta: 'ATENDIDO' }],
    });
    await gravado(segundo, 'v2');
  });

  it('envia de novo o item mudado enquanto o envio dele estava em curso', async () => {
    await tela.abrir();
    await marcar(0);
    await aguardarOEnvio();
    const primeiro = envio();

    await marcar(0, 2);
    await gravado(primeiro);
    await aguardarOEnvio();

    const segundo = envio();
    expect(segundo.request.body.marcacoes).toEqual([{ chave: 'c1', resposta: 'NAO_SE_APLICA' }]);
    await gravado(segundo, 'v2');
  });

  it('manda resposta nula ao tirar a marcação e nada quando a escolha volta ao gravado', async () => {
    await tela.abrir(comItens({ itensDeConferencia: [{ ...ITENS[0], resposta: 'ATENDIDO' }] }));

    await marcar(0, 1);
    await marcar(0, 0);
    await aguardarOEnvio();
    semEnvio();

    await tela.clicar('Limpar resposta: Item um');
    await aguardarOEnvio();
    const pedido = envio();
    expect(pedido.request.body.marcacoes).toEqual([{ chave: 'c1', resposta: null }]);
    await gravado(pedido);
  });

  it('depois de mudança em outra aba, lê de novo, guarda a escolha e só grava a pedido', async () => {
    await tela.abrir();
    await marcar(0, 1);
    await aguardarOEnvio();
    await tela.recusar(envio(), 409, {
      code: 'uniplus.selecao.conferencia_da_banca.alterada_em_outra_aba',
    });

    await tela.responder(
      comItens({
        itensDeConferencia: [{ ...ITENS[0], resposta: 'ATENDIDO' }, ITENS[1], ITENS[2]],
        rascunhoDaConferencia: { versaoDasMarcacoes: 'v9', gravadoEm: 'x' },
      }),
    );
    await aguardarOEnvio();

    semEnvio();
    expect(opcao(0, 1).checked).toBe(true);
    expect(grupo(0).textContent).toContain('mudaram em outra aba');
    expect(grupo(0).textContent).toContain('O que está gravado: Atendido.');
    await tela.clicar('Gravar o que falta');
    const repetido = envio();
    expect(repetido.request.body).toEqual({
      versaoDasMarcacoes: 'v9',
      marcacoes: [{ chave: 'c1', resposta: 'NAO_ATENDIDO' }],
    });
    await gravado(repetido, 'v10');
    expect(tela.texto()).toContain('As marcações foram gravadas.');
  });

  it('limpar durante um envio que fica sem resposta continua por gravar', async () => {
    await tela.abrir();
    await marcar(0);
    await aguardarOEnvio();
    const primeiro = envio();
    await tela.clicar('Limpar resposta: Item um');

    primeiro.error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await tela.assentar();

    expect(gravacao().pendente()).toBe(true);
    await tela.clicar('Gravar o que falta');
    const repetido = envio();
    expect(repetido.request.body.marcacoes).toEqual([{ chave: 'c1', resposta: null }]);
    await gravado(repetido);
    expect(gravacao().pendente()).toBe(false);
  });

  it('sem resposta do servidor, mantém a escolha como não gravada e permite repetir', async () => {
    await tela.abrir();
    await marcar(0);
    await aguardarOEnvio();

    envio().error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await tela.assentar();

    expect(grupo(0).textContent).toContain('Não foi gravada');
    expect(gravacao().pendente()).toBe(true);
    await tela.clicar('Gravar o que falta');
    await gravado(envio());
    expect(gravacao().pendente()).toBe(false);
  });

  it('recusados alguns itens, mostra o motivo neles e envia os demais', async () => {
    await tela.abrir();
    await marcar(0);
    await marcar(1);
    await aguardarOEnvio();

    await tela.recusar(envio(), 422, {
      errors: [{ field: 'marcacoes[0].chave', code: 'x', message: 'Item fora da lista.' }],
    });
    await tela.responder(comItens());
    await aguardarOEnvio();

    const restante = envio();
    expect(restante.request.body.marcacoes).toEqual([{ chave: 'c2', resposta: 'ATENDIDO' }]);
    await gravado(restante);
    expect(grupo(0).textContent).toContain('Item fora da lista.');
  });

  it('perdido o acesso ao gravar, tira o cadastro da tela e não envia mais', async () => {
    await tela.abrir();
    await marcar(0);
    await aguardarOEnvio();

    await tela.recusar(envio(), 404, { code: 'uniplus.selecao.avaliacao.nao_encontrada' });
    await aguardarOEnvio();

    expect(tela.texto()).toContain('As marcações não foram gravadas');
    expect(tela.todos('fieldset')).toHaveLength(0);
    expect(gravacao().pendente()).toBe(false);
  });

  it('não grava as marcações de um cadastro no outro que a tela passa a mostrar', async () => {
    await tela.abrir();
    await marcar(0);

    tela.fixture.componentRef.setInput('avaliacaoId', 'a2');
    await tela.assentar();
    tela.http
      .expectOne(URL_DO_CADASTRO.replace('/a1', '/a2'))
      .flush(comItens({ avaliacaoId: 'a2' }));
    await tela.assentar();
    await aguardarOEnvio();

    tela.http.expectNone((pedido) => pedido.method === 'PATCH');
    expect(opcao(0, 0).checked).toBe(false);
    expect(gravacao().pendente()).toBe(false);
  });

  it('suspensa para outro comando, espera o envio em curso e não começa outro', async () => {
    await tela.abrir();
    await marcar(0);
    await aguardarOEnvio();
    const emCurso = envio();
    let parada = false;

    const suspensao = gravacao()
      .suspender()
      .then(() => (parada = true));
    await marcar(1);
    expect(parada).toBe(false);
    await gravado(emCurso);
    await suspensao;
    await aguardarOEnvio();

    semEnvio();
    gravacao().retomar();
    await aguardarOEnvio();
    await gravado(envio(), 'v2');
  });

  it('avisa ao fechar a página enquanto há marcação não gravada', async () => {
    await tela.abrir();
    await marcar(0);
    const antes = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(antes);

    await aguardarOEnvio();
    await gravado(envio());
    const depois = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(depois);

    expect([antes.defaultPrevented, depois.defaultPrevented]).toEqual([true, false]);
  });
});
