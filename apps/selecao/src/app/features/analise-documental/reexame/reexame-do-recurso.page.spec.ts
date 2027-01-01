import {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  ResultadoDoDocumentoCodigo,
  SituacaoDaEntregaCodigo,
  type ItemDoReexameDto,
  type RespostaQueDispensouDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import {
  AGUARDANDO_VERIFICACAO,
  CONCLUIDO,
  DOCUMENTO_AGUARDANDO_VERIFICACAO,
  DOCUMENTO_CONCLUIDO,
  DOCUMENTO_NAO_REEXAMINADO,
  DOCUMENTO_PENDENTE,
  EM_VERIFICACAO,
  NAO_RECEBIDO,
  RECUSADO,
  ReexameNaTela,
  arquivoReenviado,
  reenviado,
  reexameAberto,
} from './reexame.testing';

const ABRIR = 'Abrir Arquivo 1 de Comprovante de renda (abre em nova aba)';
const NAO_DECIDE = 'O reexame não decide o recurso.';
const SEM_ACESSO_DO_DOCUMENTO =
  'Você não tem acesso a este documento e por isso não decide sobre ele.';
const PENDENTE_NO_CONJUNTO =
  'O recurso ainda não segue para julgamento: falta concluir o reexame nesta banca.';
const CONCLUIDO_NO_CONJUNTO = 'O reexame desta banca está concluído.';

function concluido(parcial: Partial<ItemDoReexameDto> = {}): ItemDoReexameDto {
  return reenviado({
    situacaoDoReexame: DOCUMENTO_CONCLUIDO,
    recusa: null,
    conclusao: {
      resultado: ResultadoDoDocumentoCodigo.ACEITO,
      itensDoEdital: [],
      dataDeEmissao: '2027-01-10',
    },
    ...parcial,
  });
}

function aguardando(parcial: Partial<ItemDoReexameDto> = {}): ItemDoReexameDto {
  return reenviado({
    situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO,
    recusa: null,
    arquivos: [arquivoReenviado({ situacao: EM_VERIFICACAO })],
    ...parcial,
  });
}

const RESPOSTA: RespostaQueDispensouDto = {
  resposta: {
    dadoCodigo: 'CASA_ALUGADA',
    rotulo: 'A casa é alugada?',
    descricao: 'A casa é alugada?',
    tipo: { codigo: FormaDoValorDoItemCodigo.SIM_OU_NAO, rotulo: 'Sim ou não' },
    componente: { codigo: ExibicaoDoValorDoItemCodigo.PADRAO, rotulo: 'Padrão' },
    semAcesso: false,
    valor: false,
  },
  documentos: [
    { exigencia: { id: 'x9', nome: 'Extrato do FGTS' }, outraRespostaTambemDispensou: false },
  ],
};

describe('reexame do recurso em leitura', () => {
  let tela: ReexameNaTela | undefined;

  afterEach(() => {
    tela?.desmontar();
    tela = undefined;
  });

  it('mostra o título, o aviso fixo, a situação pendente e o documento em leitura', async () => {
    tela = await new ReexameNaTela().abrirReexame(
      reexameAberto({
        itens: [reenviado({ situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO })],
      }),
    );

    expect(tela.um('h1').textContent?.trim()).toBe('Reexame de recurso');
    expect(tela.texto()).toContain(NAO_DECIDE);
    expect(tela.texto()).toContain('Pendente');
    expect(tela.texto()).toContain(PENDENTE_NO_CONJUNTO);
    expect(tela.texto()).toContain('Número da inscrição');
    expect(tela.texto()).toContain('2027000001');
    expect(tela.texto()).toContain('Leandro Teste');
    expect(tela.titulos('h3')).toEqual(['Pessoa candidata']);
    expect(tela.titulos('h4')).toEqual(['Comprovante de renda']);
    const cartao = tela.documento('Comprovante de renda').textContent ?? '';
    expect(cartao).toContain('Aguardando a verificação de segurança');
    expect(cartao).toContain('Por que não foi aceito no parecer');
    expect(cartao).toContain('A primeira folha não se lê.');
    expect(cartao).toContain('Motivo ilegivel');
    expect(cartao).toContain('9.14');
    expect(tela.todos('input, select, textarea')).toHaveLength(0);
    expect(tela.todos('button').map((botao) => botao.textContent?.trim())).not.toContain(
      'Concluir reexame',
    );
    expect(tela.texto()).not.toContain('seguiu para julgamento');
  });

  it('mostra o documento da pessoa candidata e o do familiar com os dados de cada um', async () => {
    const familiar = reenviado({
      itemId: 'i2',
      exigencia: { id: 'x2', nome: 'Documento de identidade' },
      pessoa: {
        grupoCodigo: 'MEMBROS',
        ocorrenciaId: 'membro-1',
        rotulo: 'Integrante 1',
        nome: 'Marlene Teste',
        cpf: '52998224725',
      },
      arquivos: [],
      recusa: null,
      situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO,
    });
    tela = await new ReexameNaTela().abrirReexame(
      reexameAberto({
        cpf: '52998224725',
        itens: [
          reenviado({ recusa: null, situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO }),
          familiar,
        ],
      }),
    );

    expect(tela.titulos('h3')).toEqual(['Pessoa candidata', 'Integrante 1']);
    expect(tela.titulos('h4')).toEqual(['Comprovante de renda', 'Documento de identidade']);
    expect(tela.documento('Comprovante de renda').textContent).toContain('CPF de Leandro Teste');
    expect(tela.documento('Documento de identidade').textContent).toContain('CPF de Marlene Teste');
  });

  it('informa que o recurso ainda não segue aguardando a verificação, citando os documentos', async () => {
    const outro = aguardando({
      itemId: 'i2',
      exigencia: { id: 'x2', nome: 'Documento de identidade' },
      arquivos: [],
    });
    tela = await new ReexameNaTela().abrirReexame(
      reexameAberto({ situacao: AGUARDANDO_VERIFICACAO, itens: [aguardando(), outro] }),
    );

    expect(tela.texto()).toContain(
      'O recurso ainda não segue para julgamento. Aguardando a verificação de segurança: Comprovante de renda, Documento de identidade.',
    );
    expect(tela.documento('Comprovante de renda').textContent).toContain(
      'Aguardando a verificação de segurança',
    );
    expect(tela.texto()).toContain(NAO_DECIDE);
    expect(tela.texto()).not.toContain('seguiu para julgamento');
  });

  it('diz que o reexame desta banca está concluído sem afirmar julgamento', async () => {
    const outro = aguardando({
      itemId: 'i2',
      exigencia: { id: 'x2', nome: 'Documento de identidade' },
      arquivos: [],
    });
    tela = await new ReexameNaTela().abrirReexame(
      reexameAberto({
        situacao: CONCLUIDO,
        concluidoEm: '2027-01-12T15:00:00Z',
        itens: [concluido(), outro],
      }),
    );

    expect(tela.texto()).toContain(CONCLUIDO_NO_CONJUNTO);
    expect(tela.texto()).toContain(NAO_DECIDE);
    expect(tela.texto()).toContain('Concluído em');
    expect(tela.texto()).not.toContain('julgamento');
    const cartao = tela.documento('Comprovante de renda').textContent ?? '';
    expect(cartao).toContain('Resultado');
    expect(cartao).toContain('Aceito');
    expect(cartao).toContain('10/01/2027');
    expect(tela.documento('Documento de identidade').textContent).toContain(
      'Aguardando a verificação de segurança',
    );
    expect(
      tela.um('sel-documentos-do-reexame').querySelectorAll('input, select, textarea'),
    ).toHaveLength(0);
  });

  it('documento concluído fica num só article, com dados, arquivos e contexto dentro', async () => {
    tela = await new ReexameNaTela().abrirReexame(
      reexameAberto({ situacao: CONCLUIDO, itens: [concluido()] }),
    );
    const cartao = tela.documento('Comprovante de renda');
    const artigos = tela
      .um('sel-documentos-do-reexame')
      .querySelectorAll('article, [role="article"]');
    expect(cartao.tagName.toLowerCase()).toBe('sel-decisao-registrada');
    expect(artigos).toHaveLength(1);
    expect(cartao.querySelector('sel-dados-para-conferir')).toBeTruthy();
    expect(cartao.querySelector('sel-arquivos-do-documento')).toBeTruthy();
    expect(cartao.querySelector('sel-contexto-do-documento')).toBeTruthy();
    expect(
      Array.from(cartao.querySelectorAll('ui-valor-em-consulta')).some(
        (valor) => valor.textContent?.includes('Resultado') && valor.textContent.includes('Aceito'),
      ),
    ).toBe(true);
  });

  it.each([
    { situacao: DOCUMENTO_PENDENTE, estado: 'Sem acesso' },
    { situacao: DOCUMENTO_AGUARDANDO_VERIFICACAO, estado: 'Aguardando a verificação de segurança' },
    {
      situacao: DOCUMENTO_NAO_REEXAMINADO,
      estado: 'Não reexaminado: nenhum arquivo pôde ser aberto',
    },
    { situacao: DOCUMENTO_CONCLUIDO, estado: 'Reexame concluído' },
  ])('documento sem acesso mostra a frase e «$estado»', async ({ situacao, estado }) => {
    const documento = reenviado({
      situacao: { codigo: SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO, rotulo: 'Sem acesso' },
      situacaoDoReexame: situacao,
      arquivos: [],
      recusa: null,
    });
    tela = await new ReexameNaTela().abrirReexame(reexameAberto({ itens: [documento] }));

    const cartao = tela.documento('Comprovante de renda').textContent ?? '';
    expect(cartao).toContain(SEM_ACESSO_DO_DOCUMENTO);
    expect(cartao).toContain(estado);
  });

  it('só o arquivo verificado tem botões e os arquivos fechados aparecem com o rótulo da API', async () => {
    const arquivos = [
      arquivoReenviado(),
      arquivoReenviado({ arquivoId: 'q2', rotulo: 'Arquivo 2', situacao: EM_VERIFICACAO }),
      arquivoReenviado({ arquivoId: 'q3', rotulo: 'Arquivo 3', situacao: RECUSADO }),
      arquivoReenviado({ arquivoId: 'q4', rotulo: 'Arquivo 4', situacao: NAO_RECEBIDO }),
    ];
    tela = await new ReexameNaTela().abrirReexame(
      reexameAberto({ itens: [reenviado({ arquivos })] }),
    );

    const cartao = tela.documento('Comprovante de renda');
    const botoes = Array.from(cartao.querySelectorAll('button'));
    expect(tela.texto()).not.toContain('Arquivo reenviado');
    expect(tela.botao(ABRIR)).toBeTruthy();
    expect(cartao.textContent).toContain('Arquivo 1');
    expect(cartao.textContent).toContain('(PDF, 470,8 KB)');
    expect(cartao.textContent).toContain('Situação da entrega: Entregue');
    expect(cartao.textContent).toContain('Arquivo 2: Em verificação');
    expect(cartao.textContent).toContain('Arquivo 3: Recusado na verificação');
    expect(cartao.textContent).toContain('Arquivo 4: Não recebido');
    expect(botoes).toHaveLength(2);
    expect(botoes.every((botao) => botao.getAttribute('aria-label')?.includes('Arquivo 1'))).toBe(
      true,
    );
  });

  it('não reexaminado mostra arquivo recusado e não recebido, sem botões nem campos', async () => {
    const arquivos = [
      arquivoReenviado({ situacao: RECUSADO }),
      arquivoReenviado({ arquivoId: 'q2', rotulo: 'Arquivo 2', situacao: NAO_RECEBIDO }),
    ];
    const documento = reenviado({
      situacaoDoReexame: DOCUMENTO_NAO_REEXAMINADO,
      arquivos,
      recusa: null,
    });
    tela = await new ReexameNaTela().abrirReexame(
      reexameAberto({ situacao: CONCLUIDO, itens: [documento] }),
    );

    const cartao = tela.documento('Comprovante de renda');
    expect(cartao.textContent).toContain('Não reexaminado: nenhum arquivo pôde ser aberto');
    expect(cartao.textContent).toContain('Arquivo 1: Recusado na verificação');
    expect(cartao.textContent).toContain('Arquivo 2: Não recebido');
    expect(cartao.querySelectorAll('button, input, select, textarea')).toHaveLength(0);
    expect(tela.texto()).toContain(NAO_DECIDE);
  });

  it('não mostra texto, respostas nem documento complementar do recurso', async () => {
    const corpo = {
      ...reexameAberto(),
      textoDoRecurso: 'Conteúdo sigiloso do recurso',
      respostasDoRecurso: 'Resposta do recurso',
      documentoComplementar: 'Anexo do recurso',
    };
    tela = await new ReexameNaTela().abrirComCorpo(corpo);

    expect(tela.texto()).not.toContain('Conteúdo sigiloso do recurso');
    expect(tela.texto()).not.toContain('Resposta do recurso');
    expect(tela.texto()).not.toContain('Anexo do recurso');
    expect(tela.texto()).toContain('Comprovante de renda');
  });

  it('mostra Documentos não pedidos quando a API entrega as respostas', async () => {
    tela = await new ReexameNaTela().abrirReexame(
      reexameAberto({ respostasQueDispensaram: [RESPOSTA] }),
    );

    expect(tela.texto()).toContain('Documentos não pedidos');
    expect(tela.texto()).toContain('Extrato do FGTS');
  });

  it('não mostra Documentos não pedidos quando o campo falta, e isso não é erro', async () => {
    tela = await new ReexameNaTela().abrirComCorpo({
      ...reexameAberto(),
      respostasQueDispensaram: undefined,
    });

    expect(tela.texto()).not.toContain('Documentos não pedidos');
    expect(tela.texto()).toContain('Comprovante de renda');
    expect(tela.texto()).not.toContain('Não foi possível carregar o reexame');
  });

  it('não mostra Documentos não pedidos quando a lista vem vazia', async () => {
    tela = await new ReexameNaTela().abrirReexame(reexameAberto({ respostasQueDispensaram: [] }));

    expect(tela.texto()).not.toContain('Documentos não pedidos');
    expect(tela.texto()).toContain('Comprovante de renda');
  });

  it('Atualizar reexame busca de novo e diz que nada mudou', async () => {
    tela = await new ReexameNaTela().abrirReexame();
    await tela.clicar('Atualizar reexame');
    tela.pedidoDoReexame().flush(reexameAberto());
    await tela.assentar();

    expect(tela.texto()).toContain('Nada mudou no reexame.');
    expect(tela.texto()).toContain('Leandro Teste');
  });

  it('Atualizar reexame traz a conclusão do documento que estava aguardando', async () => {
    tela = await new ReexameNaTela().abrirReexame(
      reexameAberto({ situacao: AGUARDANDO_VERIFICACAO, itens: [aguardando()] }),
    );
    expect(tela.texto()).toContain(
      'O recurso ainda não segue para julgamento. Aguardando a verificação de segurança: Comprovante de renda.',
    );

    await tela.clicar('Atualizar reexame');
    tela.pedidoDoReexame().flush(reexameAberto({ situacao: CONCLUIDO, itens: [concluido()] }));
    await tela.assentar();

    expect(tela.texto()).toContain('O reexame foi atualizado.');
    expect(tela.texto()).toContain(CONCLUIDO_NO_CONJUNTO);
    const cartao = tela.documento('Comprovante de renda').textContent ?? '';
    expect(cartao).toContain('Resultado');
    expect(cartao).toContain('Aceito');
  });

  it('Atualizar reexame que falha mantém o que está em tela', async () => {
    tela = await new ReexameNaTela().abrirReexame();
    await tela.clicar('Atualizar reexame');
    await tela.recusar(tela.pedidoDoReexame(), 500, {});

    expect(tela.texto()).toContain(
      'Não foi possível atualizar. O que está em tela continua como antes.',
    );
    expect(tela.texto()).toContain('Leandro Teste');
    expect(tela.texto()).toContain('Comprovante de renda');
  });

  it('Atualizar reexame com falta de acesso retira os dados e usa o texto do reexame', async () => {
    tela = await new ReexameNaTela().abrirReexame();
    await tela.clicar('Atualizar reexame');
    await tela.recusar(tela.pedidoDoReexame(), 404, {
      code: 'uniplus.selecao.recurso.reexame_nao_encontrado',
    });

    expect(tela.texto()).toContain('Este reexame saiu da tela');
    expect(tela.texto()).toContain(
      'Este reexame não está disponível para você. Volte aos cadastros da banca para continuar.',
    );
    expect(tela.texto()).toContain(NAO_DECIDE);
    expect(tela.texto()).not.toContain('2027000001');
    expect(tela.texto()).not.toContain('Leandro Teste');
    expect(tela.texto()).not.toContain('Este cadastro não está disponível');
    expect(tela.texto()).not.toContain('acesso a este cadastro');
  });

  it('mostra a falha da leitura e tenta de novo ao pedir', async () => {
    tela = new ReexameNaTela();
    await tela.assentar();
    await tela.recusar(tela.pedidoDoReexame(), 500, {});

    expect(tela.texto()).toContain('Não foi possível carregar o reexame');
    expect(tela.texto()).toContain(NAO_DECIDE);
    expect(tela.texto()).not.toContain('Leandro Teste');
    await tela.clicar('Tentar novamente');
    tela.pedidoDoReexame().flush(reexameAberto());
    await tela.assentar();

    expect(tela.texto()).toContain('Leandro Teste');
  });
});
