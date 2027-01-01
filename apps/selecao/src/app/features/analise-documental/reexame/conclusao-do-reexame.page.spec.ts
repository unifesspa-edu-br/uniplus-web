import { SituacaoDaEntregaCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import {
  ACEITO,
  IDENTIDADE,
  NAO_ACEITO,
  NAO_DECIDE,
  RENDA,
  aguardando,
  concluido,
  concluirComSucesso,
  identidade,
  observarArmazenamento,
} from './conclusao-do-reexame.testing';
import {
  AGUARDANDO_VERIFICACAO,
  CONCLUIDO,
  DOCUMENTO_NAO_REEXAMINADO,
  EM_VERIFICACAO,
  NAO_RECEBIDO,
  PENDENTE,
  RECUSADO,
  ReexameNaTela,
  URL_DO_REEXAME,
  arquivoReenviado,
  reenviado,
  reexameAberto,
} from './reexame.testing';

describe('conclusão do reexame', () => {
  let tela: ReexameNaTela | undefined;

  afterEach(() => {
    tela?.desmontar();
    tela = undefined;
  });

  async function abrir(reexame = reexameAberto()): Promise<ReexameNaTela> {
    tela = await new ReexameNaTela().abrirReexame(reexame);
    return tela;
  }

  it('mostra os pendentes no formulário, com o aviso fixo e sem afirmar julgamento', async () => {
    const t = await abrir();

    expect(t.um('sel-documentos-por-situacao')).toBeTruthy();
    expect(t.texto()).toContain(NAO_DECIDE);
    expect(t.texto()).toContain('Ainda não analisados (1)');
    expect(t.texto()).toContain('Falta decidir 1 documento.');
    expect(t.documento(RENDA).textContent).toContain('Por que não foi aceito no parecer');
    expect(t.documento(RENDA).textContent).toContain('A primeira folha não se lê.');
    expect(t.botao('Concluir reexame').getAttribute('aria-disabled')).toBeNull();
    expect(t.texto()).not.toContain('seguiu para julgamento');
  });

  it('faltando decisão, o botão funciona, marca cada documento e foca o primeiro', async () => {
    const t = await abrir(reexameAberto({ itens: [reenviado(), identidade()] }));
    await t.clicar('Concluir reexame');

    t.http.expectNone(`${URL_DO_REEXAME}/conclusao`);
    expect(t.documento(RENDA).textContent).toContain(
      'Decida se o documento é aceito ou não aceito.',
    );
    expect(t.documento(IDENTIDADE).textContent).toContain(
      'Decida se o documento é aceito ou não aceito.',
    );
    expect(t.documento(RENDA).contains(document.activeElement)).toBe(true);
  });

  it('com um decidido e outro sem decisão, não envia e foca o que falta', async () => {
    const t = await abrir(reexameAberto({ itens: [reenviado(), identidade()] }));
    await t.aceitar(RENDA);
    await t.clicar('Concluir reexame');

    expect(t.documento(RENDA).textContent).not.toContain('Decida se o documento');
    expect(t.documento(IDENTIDADE).textContent).toContain(
      'Decida se o documento é aceito ou não aceito.',
    );
    expect(t.documento(IDENTIDADE).contains(document.activeElement)).toBe(true);
    t.http.expectNone(`${URL_DO_REEXAME}/conclusao`);
  });

  it('envia só os pendentes e, depois de atualizar, envia só o documento que voltou', async () => {
    const t = await abrir(
      reexameAberto({
        situacao: AGUARDANDO_VERIFICACAO,
        itens: [
          reenviado(),
          aguardando({
            ...identidade(),
            arquivos: [arquivoReenviado({ situacao: EM_VERIFICACAO })],
          }),
        ],
      }),
    );
    expect(t.texto()).toContain('Documentos que não se decidem agora');
    await t.aceitar(RENDA);
    await t.clicar('Concluir reexame');
    const primeiro = t.pedidoDaConclusao();
    expect(primeiro.request.body).toEqual({
      itens: [{ itemId: 'i1', resultado: ACEITO, motivoId: null, texto: null, itensDoEdital: [] }],
    });
    await t.responderConclusao(primeiro);
    await t.relerCom(
      reexameAberto({
        situacao: AGUARDANDO_VERIFICACAO,
        itens: [concluido(), aguardando(identidade())],
      }),
    );
    expect(t.texto()).toContain(
      'Conclusão registrada. Ainda falta: Documento de identidade, Integrante 1.',
    );
    await t.clicar('Atualizar reexame');
    await t.relerCom(reexameAberto({ situacao: PENDENTE, itens: [concluido(), identidade()] }));
    expect(t.titulos('article')).toHaveLength(1);
    expect(t.documento(RENDA).querySelectorAll('input, select, textarea')).toHaveLength(0);
    await t.naoAceitar(IDENTIDADE, 'Falta a folha.');
    await t.clicar('Concluir reexame');
    const segundo = t.pedidoDaConclusao();
    expect(segundo.request.body).toEqual({
      itens: [
        {
          itemId: 'i2',
          resultado: NAO_ACEITO,
          motivoId: 'ilegivel',
          texto: 'Falta a folha.',
          itensDoEdital: [],
        },
      ],
    });
    await t.responderConclusao(segundo);
    await t.relerCom(
      reexameAberto({
        situacao: CONCLUIDO,
        concluidoEm: '2027-01-12T15:00:00Z',
        itens: [
          concluido(),
          concluido({ itemId: 'i2', exigencia: { id: 'x2', nome: IDENTIDADE } }),
        ],
      }),
    );
  });

  it('documento não entregue pede a data de emissão e a envia no pedido', async () => {
    const t = await abrir(
      reexameAberto({
        itens: [
          reenviado({
            situacao: { codigo: SituacaoDaEntregaCodigo.NAO_ENTREGUE, rotulo: 'Não entregue' },
            pedeDataDeEmissao: true,
          }),
        ],
      }),
    );
    expect(t.documento(RENDA).querySelector('input[type="date"]')).toBeNull();
    await t.aceitar(RENDA);
    await t.preencherData(RENDA, '2027-02-01');
    await t.clicar('Concluir reexame');
    const pedido = t.pedidoDaConclusao();
    expect(pedido.request.body).toEqual({
      itens: [
        {
          itemId: 'i1',
          resultado: ACEITO,
          motivoId: null,
          texto: null,
          itensDoEdital: [],
          dataDeEmissao: '2027-02-01',
        },
      ],
    });
    await t.responderConclusao(pedido);
    await t.relerCom(
      reexameAberto({
        situacao: CONCLUIDO,
        concluidoEm: '2027-01-12T15:00:00Z',
        itens: [concluido({ pedeDataDeEmissao: true })],
      }),
    );
  });

  it('diz que o reexame foi concluído sem afirmar julgamento', async () => {
    const t = await abrir();
    await t.aceitar(RENDA);
    await t.clicar('Concluir reexame');
    await concluirComSucesso(t);

    expect(t.texto()).toContain('Conclusão registrada.');
    expect(t.texto()).toContain('O reexame desta banca está concluído.');
    expect(t.texto()).toContain(NAO_DECIDE);
    expect(t.texto()).not.toContain('julgamento');
    expect(t.texto()).toContain('Concluído em');
    expect(t.documento(RENDA).textContent).toContain('Aceito');
  });

  it('documento não reexaminado mostra os arquivos fechados e não impede concluir', async () => {
    const arquivos = [
      arquivoReenviado({ situacao: RECUSADO }),
      arquivoReenviado({ arquivoId: 'q2', rotulo: 'Arquivo 2', situacao: NAO_RECEBIDO }),
    ];
    const naoReexaminado = reenviado({
      situacaoDoReexame: DOCUMENTO_NAO_REEXAMINADO,
      arquivos,
      recusa: null,
    });
    const t = await abrir(reexameAberto({ itens: [naoReexaminado, identidade()] }));

    expect(t.texto()).toContain('Não reexaminado: nenhum arquivo pôde ser aberto');
    expect(t.texto()).toContain('Arquivo 1: Recusado na verificação');
    expect(t.texto()).toContain('Arquivo 2: Não recebido');
    expect(t.documento(RENDA).querySelectorAll('button, input, select, textarea')).toHaveLength(0);
    expect(t.botao('Concluir reexame').getAttribute('aria-disabled')).toBeNull();
    await t.aceitar(IDENTIDADE);
    await t.clicar('Concluir reexame');
    const pedido = t.pedidoDaConclusao();
    expect(pedido.request.body).toEqual({
      itens: [{ itemId: 'i2', resultado: ACEITO, motivoId: null, texto: null, itensDoEdital: [] }],
    });
    await concluirComSucesso(
      t,
      reexameAberto({
        situacao: CONCLUIDO,
        itens: [
          naoReexaminado,
          concluido({ itemId: 'i2', exigencia: { id: 'x2', nome: IDENTIDADE } }),
        ],
      }),
      pedido,
    );
  });

  it('documento concluído não tem campos mesmo com outro aguardando', async () => {
    const t = await abrir(
      reexameAberto({
        situacao: CONCLUIDO,
        itens: [concluido(), aguardando(identidade())],
      }),
    );

    expect(
      t.todos('sel-documentos-do-reexame input, sel-documentos-do-reexame textarea'),
    ).toHaveLength(0);
    expect(t.todos('button').map((b) => b.textContent?.trim())).not.toContain('Concluir reexame');
    expect(t.documento(RENDA).textContent).toContain('Aceito');
    expect(t.documento(IDENTIDADE).textContent).toContain('Aguardando a verificação de segurança');
  });

  it('o aviso fixo aparece em leitura, pendente e concluído', async () => {
    tela = new ReexameNaTela();
    await tela.assentar();
    expect(tela.texto()).toContain(NAO_DECIDE);
    tela.pedidoDoReexame().flush(reexameAberto());
    await tela.assentar();
    expect(tela.texto()).toContain(NAO_DECIDE);
    await tela.aceitar(RENDA);
    await tela.clicar('Concluir reexame');
    await concluirComSucesso(tela);
    expect(tela.texto()).toContain(NAO_DECIDE);
  });

  it('o aviso fixo aparece na retirada por falta de acesso', async () => {
    tela = new ReexameNaTela();
    await tela.assentar();
    await tela.recusar(tela.pedidoDoReexame(), 404, {
      code: 'uniplus.selecao.recurso.reexame_nao_encontrado',
    });
    expect(tela.texto()).toContain(NAO_DECIDE);
  });

  it('segundo clique durante o envio não manda outro pedido', async () => {
    const t = await abrir();
    await t.aceitar(RENDA);
    await t.clicar('Concluir reexame');
    const pedido = t.pedidoDaConclusao();
    const botao = t.botao('Concluir reexame');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(t.motivoDo(botao)).toContain('Aguarde a conclusão do reexame terminar.');
    expect(t.documento(RENDA).querySelectorAll('input:not(:disabled)')).toHaveLength(0);
    botao.click();
    await t.assentar();
    t.http.expectNone(`${URL_DO_REEXAME}/conclusao`);
    await concluirComSucesso(t, undefined, pedido);
  });

  it.each([
    [
      'podeConcluir false sem impedimentos',
      false,
      [],
      'Não é possível concluir este reexame agora.',
    ],
    [
      'podeConcluir false com impedimento da API',
      false,
      [{ codigo: 'c1', mensagem: 'Banca encerrada.' }],
      'Banca encerrada.',
    ],
    [
      'podeConcluir ausente com impedimento da API',
      undefined,
      [{ codigo: 'c2', mensagem: 'Pendência administrativa.' }],
      'Pendência administrativa.',
    ],
  ])(
    'botão indisponível com motivo ligado: %s',
    async (_nome, podeConcluir, impedimentos, texto) => {
      const reexame = {
        ...reexameAberto({ impedimentos }),
        ...(podeConcluir === undefined ? {} : { podeConcluir }),
      };
      const t = await abrir(reexame);
      const botao = t.botao('Concluir reexame');
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(t.motivoDo(botao)).toContain(texto);
      await t.aceitar(RENDA);
      botao.click();
      await t.assentar();
      t.http.expectNone(`${URL_DO_REEXAME}/conclusao`);
    },
  );

  it('podeConcluir verdadeiro não deixa o impedimento da API impedir', async () => {
    const t = await abrir(
      reexameAberto({
        podeConcluir: true,
        impedimentos: [{ codigo: 'c1', mensagem: 'Banca encerrada.' }],
      }),
    );
    expect(t.botao('Concluir reexame').getAttribute('aria-disabled')).toBeNull();
    expect(t.texto()).not.toContain('Banca encerrada.');
  });

  it('o botão fica indisponível por motivo enquanto relê o reexame', async () => {
    const t = await abrir();
    await t.aceitar(RENDA);
    await t.clicar('Concluir reexame');
    await t.responderConclusao(t.pedidoDaConclusao());
    const botao = t.botao('Concluir reexame');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(t.motivoDo(botao)).toContain('Aguarde o reexame terminar de carregar.');
    await t.relerCom(
      reexameAberto({
        situacao: CONCLUIDO,
        concluidoEm: '2027-01-12T15:00:00Z',
        itens: [concluido()],
      }),
    );
    expect(t.todos('button').map((b) => b.textContent?.trim())).not.toContain('Concluir reexame');
  });

  it('Atualizar reexame preserva o texto digitado', async () => {
    const t = await abrir();
    await t.naoAceitar(RENDA, 'Texto guardado.');
    await t.clicar('Atualizar reexame');
    await t.relerCom(reexameAberto());

    const area = t.documento(RENDA).querySelector<HTMLTextAreaElement>('textarea');
    expect(area?.value).toBe('Texto guardado.');
    expect(t.documento(RENDA).textContent).not.toContain('Decida se o documento');
  });

  it('documento que vai aguardar guarda o digitado e o devolve quando volta a pendente', async () => {
    const t = await abrir();
    await t.naoAceitar(RENDA, 'Texto guardado.');
    await t.clicar('Atualizar reexame');
    await t.relerCom(
      reexameAberto({
        situacao: AGUARDANDO_VERIFICACAO,
        itens: [aguardando({ arquivos: [arquivoReenviado({ situacao: EM_VERIFICACAO })] })],
      }),
    );
    expect(t.elemento.querySelector('sel-documentos-por-situacao')).toBeNull();
    expect(t.texto()).not.toContain('Decisão sobre');
    expect(t.um('sel-escritos-por-copiar').textContent).toContain('Texto guardado.');
    await t.clicar('Atualizar reexame');
    await t.relerCom(reexameAberto());
    const area = t.documento(RENDA).querySelector<HTMLTextAreaElement>('textarea');
    expect(area?.value).toBe('Texto guardado.');
  });

  it('não consulta sozinho, não guarda dados no navegador nem mostra quem concluiu', async () => {
    const titulo = document.title;
    const endereco = window.location.href;
    const conferirQueNadaFoiGravado = observarArmazenamento();
    const t = await new ReexameNaTela().abrirComCorpo({
      ...reexameAberto({ situacao: CONCLUIDO, itens: [concluido()] }),
      concluidoPor: 'Marlene Teste',
    });
    tela = t;
    expect(document.title).toBe(titulo);
    expect(window.location.href).toBe(endereco);
    expect(t.texto()).not.toContain('Marlene Teste');
    expect(t.texto()).not.toContain('concluído por');
    await new Promise((resolve) => setTimeout(resolve, 30));
    t.http.expectNone(() => true);
    conferirQueNadaFoiGravado();
  });
});
