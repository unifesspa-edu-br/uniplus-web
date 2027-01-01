import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ResultadoDoDocumentoCodigo,
  type ItemDoReexameDto,
  type ReexameAbertoDto,
} from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { ESCOLHAS_PERDIDAS } from '../../comum-das-bancas/confirmacao-de-saida';
import {
  AGUARDANDO_VERIFICACAO,
  CONCLUIDO,
  DOCUMENTO_AGUARDANDO_VERIFICACAO,
  DOCUMENTO_CONCLUIDO,
  ReexameNaTela,
  URL_DO_REEXAME,
  reenviado,
  reexameAberto,
  rotaDoReexame,
  urlDoReexame,
} from './reexame.testing';

const RENDA = 'Comprovante de renda';
const ABRIR = 'Abrir Arquivo 1 de Comprovante de renda (abre em nova aba)';
const ENDERECO = 'https://armazenamento.invalid/q1';
const TEXTO = 'Texto guardado.';
const REGISTRADO = 'Conclusão registrada.';
const AINDA_NAO_SABEMOS = 'Ainda não sabemos se o reexame foi registrado';
const NAO_REGISTRADO =
  'O reexame ainda não aparece como registrado. Consulte de novo antes de tentar outra vez.';
const DIFERENTE = 'O reexame consultado é diferente do enviado. Confira abaixo o que vale.';
const TALVEZ = 'O reexame pode já ter sido registrado.';
const SEM_ACESSO_REEXAME =
  'Você não tem mais acesso a este reexame. Volte aos cadastros da banca para continuar.';
const INDISPONIVEL_REEXAME =
  'Este reexame não está disponível para você. Volte aos cadastros da banca para continuar.';

function itemGravado(texto = TEXTO): ItemDoReexameDto {
  return reenviado({
    recusa: null,
    situacaoDoReexame: DOCUMENTO_CONCLUIDO,
    conclusao: {
      resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
      motivo: { motivoDeDecisaoId: 'ilegivel', codigo: 'ILEGIVEL', descricao: 'Motivo ilegivel' },
      texto,
      itensDoEdital: [],
    },
  });
}

function reexameGravado(texto = TEXTO): ReexameAbertoDto {
  return reexameAberto({
    situacao: CONCLUIDO,
    concluidoEm: '2027-01-12T15:00:00Z',
    itens: [itemGravado(texto)],
  });
}

describe('envio da conclusão do reexame sem resposta', () => {
  let tela: ReexameNaTela | undefined;

  afterEach(() => {
    try {
      tela?.desmontar();
    } finally {
      tela = undefined;
      vi.restoreAllMocks();
    }
  });

  async function abrir(reexame = reexameAberto()): Promise<ReexameNaTela> {
    tela = await new ReexameNaTela().abrirReexame(reexame);
    return tela;
  }

  async function enviarSemResposta(t: ReexameNaTela): Promise<TestRequest> {
    await t.naoAceitar(RENDA, TEXTO);
    await t.clicar('Concluir reexame');
    const pedido = t.pedidoDaConclusao();
    await t.perderResposta(pedido);
    return pedido;
  }

  async function naoRegistrado(t: ReexameNaTela): Promise<TestRequest> {
    const pedido = await enviarSemResposta(t);
    await t.relerCom(reexameAberto());
    await t.relerCom(reexameAberto());
    return pedido;
  }

  function camposDesabilitados(t: ReexameNaTela): number {
    return t
      .documento(RENDA)
      .querySelectorAll('input:not(:disabled), textarea:not(:disabled), select:not(:disabled)')
      .length;
  }

  it('consulta e, com o reexame registrado, confirma sem oferecer repetir', async () => {
    const t = await abrir();
    await enviarSemResposta(t);

    expect(t.texto()).toContain(AINDA_NAO_SABEMOS);
    expect(t.botao('Concluir reexame').getAttribute('aria-disabled')).toBe('true');
    expect(camposDesabilitados(t)).toBe(0);
    await t.relerCom(reexameGravado());
    await t.relerCom(reexameGravado());

    expect(t.texto()).toContain(REGISTRADO);
    expect(t.texto()).toContain('O reexame desta banca está concluído.');
    expect(t.texto()).not.toContain(AINDA_NAO_SABEMOS);
    expect(t.todos('sel-documentos-por-situacao')).toHaveLength(0);
    expect(t.um('sel-escritos-por-copiar').textContent).not.toContain(TEXTO);
    expect(t.todos('button').map((b) => b.textContent?.trim())).not.toContain('Consultar de novo');
    t.http.expectNone(() => true);
  });

  it('com o reexame não registrado, mantém o digitado e repete com a mesma chave', async () => {
    const t = await abrir();
    const primeiro = await naoRegistrado(t);

    expect(t.texto()).toContain(NAO_REGISTRADO);
    expect(document.activeElement?.getAttribute('role')).toBe('status');
    const area = t.documento(RENDA).querySelector<HTMLTextAreaElement>('textarea');
    expect(area?.value).toBe(TEXTO);
    expect(camposDesabilitados(t)).toBeGreaterThan(0);
    expect(t.botao('Concluir reexame').getAttribute('aria-disabled')).toBeNull();
    await t.clicar('Concluir reexame');
    const segundo = t.pedidoDaConclusao();
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    expect(segundo.request.body).toEqual(primeiro.request.body);
    await t.responderConclusao(segundo);
    await t.relerCom(reexameGravado());

    expect(t.texto()).toContain(REGISTRADO);
  });

  it('mudado o conteúdo antes de repetir, o pedido e a chave são novos', async () => {
    const t = await abrir();
    const primeiro = await naoRegistrado(t);
    const area = t.documento(RENDA).querySelector<HTMLTextAreaElement>('textarea');
    await t.escrever(area as HTMLTextAreaElement, 'Outro texto.');
    await t.clicar('Concluir reexame');
    const segundo = t.pedidoDaConclusao();
    expect(segundo.request.headers.get('Idempotency-Key')).not.toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    expect(segundo.request.body).not.toEqual(primeiro.request.body);
    await t.responderConclusao(segundo);
    await t.relerCom(reexameGravado('Outro texto.'));

    expect(t.texto()).toContain(REGISTRADO);
  });

  it('com o reexame diferente já registrado, mostra o que vale e deixa o texto para copiar', async () => {
    const t = await abrir();
    await enviarSemResposta(t);
    await t.relerCom(reexameGravado('Outro texto gravado.'));

    expect(t.texto()).toContain(DIFERENTE);
    await t.relerCom(reexameGravado('Outro texto gravado.'));

    expect(t.texto()).toContain(DIFERENTE);
    expect(t.documento(RENDA).querySelectorAll('input, textarea, select')).toHaveLength(0);
    expect(t.um('sel-escritos-por-copiar').textContent).toContain(TEXTO);
    expect(t.texto()).not.toContain(REGISTRADO);
    t.http.expectNone(() => true);
  });

  it('com a consulta também sem resposta, trava os campos até consultar de novo', async () => {
    const t = await abrir();
    await enviarSemResposta(t);
    t.pedidoDoReexame().error(new ProgressEvent('error'));
    await t.assentar();

    expect(t.texto()).toContain('porque a consulta também falhou');
    const botao = t.botao('Concluir reexame');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(t.motivoDo(botao)).toContain(
      'Antes de enviar de novo, é preciso saber se o reexame foi registrado.',
    );
    expect(camposDesabilitados(t)).toBe(0);
    botao.click();
    await t.assentar();
    t.http.expectNone(`${URL_DO_REEXAME}/conclusao`);
    await t.clicar('Consultar de novo');
    await t.relerCom(reexameGravado());
    await t.relerCom(reexameGravado());

    expect(t.texto()).toContain(REGISTRADO);
    expect(t.texto()).not.toContain('porque a consulta também falhou');
    expect(t.todos('sel-documentos-por-situacao')).toHaveLength(0);
    expect(t.todos('button').map((b) => b.textContent?.trim())).not.toContain('Consultar de novo');
  });

  it('registro descoberto por «Consultar de novo» não deixa erro no documento que volta a pendente', async () => {
    const t = await abrir(
      reexameAberto({
        situacao: AGUARDANDO_VERIFICACAO,
        itens: [
          reenviado(),
          reenviado({
            itemId: 'i2',
            exigencia: { id: 'x2', nome: 'Documento de identidade' },
            arquivos: [],
            recusa: null,
            situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO,
          }),
        ],
      }),
    );
    await t.naoAceitar(RENDA, TEXTO);
    await t.clicar('Concluir reexame');
    await t.perderResposta(t.pedidoDaConclusao());
    t.pedidoDoReexame().error(new ProgressEvent('error'));
    await t.assentar();
    const leitura = reexameAberto({
      itens: [
        itemGravado(),
        reenviado({
          itemId: 'i2',
          exigencia: { id: 'x2', nome: 'Documento de identidade' },
          arquivos: [],
          recusa: null,
        }),
      ],
    });
    await t.clicar('Consultar de novo');
    await t.relerCom(leitura);
    await t.relerCom(leitura);

    const segunda = t.documento('Documento de identidade').textContent ?? '';
    expect(segunda).not.toContain('Decida se o documento é aceito ou não aceito.');
  });

  it.each([
    [403, 'Seu acesso a este reexame terminou', SEM_ACESSO_REEXAME],
    [404, 'Este reexame saiu da tela', INDISPONIVEL_REEXAME],
  ])(
    'a consulta recusada com %s retira os dados e descarta a abertura de arquivo',
    async (status, titulo, mensagem) => {
      const aba = { opener: window as Window | null, location: { href: '' }, close: vi.fn() };
      vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
      const t = await abrir();
      await t.clicar(ABRIR);
      const arquivo = t.http.expectOne(`${URL_DO_REEXAME}/arquivos/q1/acesso?forma=PARA_VER`);
      await t.naoAceitar(RENDA, TEXTO);
      await t.clicar('Concluir reexame');
      await t.perderResposta(t.pedidoDaConclusao());
      await t.recusar(t.pedidoDoReexame(), status, {
        code:
          status === 403
            ? 'uniplus.auth.forbidden'
            : 'uniplus.selecao.recurso.reexame_nao_encontrado',
      });

      const retirada = t.um('sel-cadastro-retirado');
      expect(retirada.textContent).toContain(titulo);
      expect(retirada.textContent).toContain(mensagem);
      expect(t.todos('article, textarea, input, select')).toHaveLength(0);
      expect(t.um('sel-escritos-por-copiar').textContent).toContain(TEXTO);
      if (!arquivo.cancelled) {
        arquivo.flush({ url: ENDERECO, expiraEm: '2027-02-03T14:35:00Z' });
        await t.assentar();
      }
      expect(aba.location.href).toBe('');
      expect(aba.close).toHaveBeenCalled();
    },
  );

  it('aceite que chega depois da perda de acesso é dito na retirada', async () => {
    const t = await abrir();
    await t.naoAceitar(RENDA, TEXTO);
    await t.clicar('Concluir reexame');
    const conclusao = t.pedidoDaConclusao();
    await t.clicar('Atualizar reexame');
    await t.recusar(t.pedidoDoReexame(), 404, {
      code: 'uniplus.selecao.recurso.reexame_nao_encontrado',
    });
    await t.responderConclusao(conclusao);

    const retirada = t.um('sel-cadastro-retirado');
    expect(retirada.textContent).toContain('Este reexame saiu da tela');
    expect(retirada.textContent).toContain('O reexame foi registrado.');
    expect(t.todos('article, textarea, input, select')).toHaveLength(0);
    expect(t.um('sel-escritos-por-copiar').textContent).toContain(TEXTO);
  });

  it('trocar de recurso com o envio em andamento não passa nada para a tela nova', async () => {
    const rota = new BehaviorSubject(rotaDoReexame('r1'));
    tela = new ReexameNaTela(rota.asObservable());
    await tela.abrirReexame(reexameAberto());
    await tela.naoAceitar(RENDA, 'Texto do recurso um.');
    await tela.clicar('Concluir reexame');
    const postR1 = tela.pedidoDaConclusao('r1');
    const chaveR1 = postR1.request.headers.get('Idempotency-Key');
    rota.next(rotaDoReexame('r2'));
    await tela.assentar();
    tela
      .pedidoDoReexame(urlDoReexame('r2'))
      .flush(
        reexameAberto({ recursoId: 'r2', numeroInscricao: '2027000002', nome: 'Marlene Teste' }),
      );
    await tela.assentar();
    await tela.recusar(postR1, 422, {
      code: 'uniplus.selecao.parecer_da_banca.resultado_invalido',
      errors: [{ field: 'itens[0].texto', code: 'c.texto', message: 'API: texto recusado.' }],
    });

    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(0);
    expect(tela.texto()).not.toContain('API: texto recusado.');
    expect(tela.texto()).not.toContain('Texto do recurso um.');
    expect(tela.texto()).toContain('Marlene Teste');
    expect(tela.texto()).not.toContain('Leandro Teste');
    expect(tela.documento(RENDA).querySelector('textarea')).toBeNull();
    await tela.aceitar(RENDA);
    await tela.clicar('Concluir reexame');
    const postR2 = tela.pedidoDaConclusao('r2');
    expect(postR2.request.headers.get('Idempotency-Key')).not.toBe(chaveR1);
    expect(postR2.request.body).toEqual({
      itens: [
        {
          itemId: 'i1',
          resultado: ResultadoDoDocumentoCodigo.ACEITO,
          motivoId: null,
          texto: null,
          itensDoEdital: [],
        },
      ],
    });
    await tela.responderConclusao(postR2);
    await tela.relerCom(
      reexameAberto({
        recursoId: 'r2',
        numeroInscricao: '2027000002',
        nome: 'Marlene Teste',
        situacao: CONCLUIDO,
        itens: [
          reenviado({
            recusa: null,
            situacaoDoReexame: DOCUMENTO_CONCLUIDO,
            conclusao: {
              resultado: ResultadoDoDocumentoCodigo.ACEITO,
              itensDoEdital: [],
            },
          }),
        ],
      }),
      urlDoReexame('r2'),
    );

    expect(tela.texto()).toContain(REGISTRADO);
    expect(tela.texto()).not.toContain('Leandro Teste');
  });

  it('pede confirmação com o que está digitado, com o envio pendente e não depois da retirada', async () => {
    const t = await abrir();
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    const sair = () => t.fixture.componentInstance.confirmarSaida();

    expect(sair()).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
    await t.naoAceitar(RENDA, TEXTO);
    expect(sair()).toBe(false);
    expect(confirmar).toHaveBeenLastCalledWith(`${ESCOLHAS_PERDIDAS} Sair mesmo assim?`);
    await t.clicar('Concluir reexame');
    expect(sair()).toBe(false);
    expect(confirmar).toHaveBeenLastCalledWith(`${TALVEZ} Sair mesmo assim?`);
    await t.recusar(t.pedidoDaConclusao(), 404, {
      code: 'uniplus.selecao.recurso.reexame_nao_encontrado',
      detail: 'API: reexame não encontrado.',
    });
    expect(sair()).toBe(true);
    expect(confirmar).toHaveBeenCalledTimes(2);
  });
});
