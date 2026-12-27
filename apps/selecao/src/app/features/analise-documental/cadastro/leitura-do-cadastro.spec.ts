import {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  SituacaoDaEntregaCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CadastroNaTela, RENDA, cadastroAberto, item } from './cadastro.testing';
import { AVISO_DE_VINCULO_NAO_VERIFICADO } from './documento-do-cadastro';
import { LeituraDoCadastro } from './leitura-do-cadastro';

describe('leitura do cadastro aberto', () => {
  let tela: CadastroNaTela;

  beforeEach(() => {
    tela = new CadastroNaTela();
  });

  afterEach(() => tela.desmontar());

  const leitura = () => tela.fixture.debugElement.injector.get(LeituraDoCadastro);

  it.each([
    [{ itens: undefined }, 'Os documentos deste cadastro ainda não estão disponíveis'],
    [{ itens: [], enviadoEm: undefined }, 'A pessoa convocada não enviou documentos.'],
    [{ itens: [] }, 'Nenhum documento deste cadastro cabe a esta banca.'],
    [{ dadosDeclarados: undefined }, 'Os dados declarados ainda não estão disponíveis'],
    [{ dadosDeclarados: [] }, 'Não há dados declarados para mostrar neste cadastro.'],
  ])('campo ausente e vazio têm textos próprios: %o', async (parcial, esperado) => {
    await tela.abrir(cadastroAberto(parcial));

    expect(tela.texto()).toContain(esperado);
  });

  it('mostra os dados declarados como vieram, com sem acesso e sem resposta escritos', async () => {
    const dado = {
      descricao: '',
      tipo: { codigo: FormaDoValorDoItemCodigo.TEXTO, rotulo: 'Texto' },
      componente: { codigo: ExibicaoDoValorDoItemCodigo.CPF, rotulo: 'CPF' },
      semAcesso: false,
    } as const;
    await tela.abrir(
      cadastroAberto({
        dadosDeclarados: [
          {
            formularioCodigo: 'F',
            codigo: 'F',
            titulo: 'Composição familiar',
            itens: [
              { ...dado, dadoCodigo: 'CPF', rotulo: 'CPF', valor: '***.999.999-**' },
              { ...dado, dadoCodigo: 'R', rotulo: 'Renda', semAcesso: true },
              { ...dado, dadoCodigo: 'E', rotulo: 'Escola' },
            ],
            grupos: [],
          },
        ],
      }),
    );

    const dados = tela.um('sel-dados-declarados');
    expect(tela.titulos('sel-dados-declarados h3')).toEqual(['Composição familiar']);
    expect(dados.textContent).toContain('***.999.999-**');
    expect(dados.textContent).toContain('Sem acesso');
    expect(dados.textContent).toContain('Sem resposta');
    expect(dados.querySelector('button')).toBeNull();
  });

  it.each([
    [404, 'uniplus.recurso.nao_encontrado', 'Este cadastro não está disponível para você.'],
    [403, 'uniplus.auth.impedido_por_inscricao_no_processo', 'Você tem inscrição neste processo'],
  ])('a recusa %s diz por que não abriu, sem dados', async (status, code, esperado) => {
    await tela.assentar();

    await tela.recusar(tela.pedidoDoCadastro(), status, { code });

    expect(tela.texto()).toContain(esperado);
    expect(tela.todos('article, ui-valor-em-consulta')).toHaveLength(0);
  });

  it('na falha oferece tentar de novo e lê outra vez', async () => {
    await tela.assentar();
    await tela.recusar(tela.pedidoDoCadastro(), 500, { title: 'Falhou' });

    expect(tela.um('ui-falha-de-leitura').textContent).toContain(
      'Não foi possível carregar o cadastro',
    );
    tela.um<HTMLButtonElement>('ui-falha-de-leitura button').click();
    await tela.assentar();
    await tela.responder(cadastroAberto());
  });

  it('lista os documentos por pessoa, com a situação da entrega por escrito', async () => {
    const naoEntregue = item({
      itemId: 'i3',
      exigencia: { id: 'x3', nome: 'Laudo' },
      situacao: { codigo: SituacaoDaEntregaCodigo.NAO_ENTREGUE, rotulo: 'Não entregue' },
      dispensada: true,
      arquivos: undefined,
    });
    const semAcesso = item({
      itemId: 'i4',
      exigencia: { id: 'x4', nome: 'Declaração' },
      pessoa: { grupoCodigo: 'MEMBROS', ocorrenciaId: 'm2', rotulo: 'Integrante 1' },
      situacao: {
        codigo: SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO,
        rotulo: 'Entregue, sem acesso',
      },
      arquivos: undefined,
    });

    await tela.abrir(cadastroAberto({ itens: [RENDA, naoEntregue, semAcesso] }));

    expect(tela.titulos('sel-documentos-do-cadastro h3')).toEqual([
      'Documentos do cadastro',
      'Integrante 1',
    ]);
    expect(tela.documento('Laudo').textContent).toContain('Não apresentado (exigência dispensada)');
    expect(tela.documento('Declaração').textContent).toContain('Entregue, sem acesso');
    expect(tela.documento('Declaração').querySelector('button')).toBeNull();
  });

  it('diz quando o documento foi enviado e se ainda não se sabe que ele é exigido', async () => {
    const semSaber = item({
      itemId: undefined,
      exigencia: { id: 'x5', nome: 'Certidão' },
      situacao: { codigo: SituacaoDaEntregaCodigo.NAO_ENTREGUE, rotulo: 'Não entregue' },
      indefinida: true,
      arquivos: undefined,
    });
    const enviado = item({ envio: { enviadoEm: '2027-01-12T14:20:00Z' }, indefinida: false });

    await tela.abrir(cadastroAberto({ itens: [enviado, semSaber] }));

    expect(tela.documento('Comprovante de renda').textContent).toContain(
      'Situação da entrega: Entregue, enviado em 12/01/2027',
    );
    expect(tela.documento('Certidão').textContent).toContain(
      'Não apresentado (ainda não se sabe se a exigência vale)',
    );
  });

  const NAO_ENTREGUE = { codigo: SituacaoDaEntregaCodigo.NAO_ENTREGUE, rotulo: 'Não entregue' };
  const SEM_ACESSO = {
    codigo: SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO,
    rotulo: 'Entregue, sem acesso',
  };

  it.each([
    [{ situacao: NAO_ENTREGUE }, 'Não apresentado (documento facultativo)'],
    [
      { situacao: NAO_ENTREGUE, dispensada: true },
      'Não apresentado (documento facultativo) (exigência dispensada)',
    ],
    [{ situacao: SEM_ACESSO }, 'Entregue, sem acesso (documento facultativo)'],
    [{ envio: { enviadoEm: '2027-01-12T14:20:00Z' } }, ' (documento facultativo)'],
  ])(
    'o facultativo é dito junto de qualquer situação da entrega: %o',
    async (parcial, esperado) => {
      await tela.abrir(cadastroAberto({ itens: [item({ ...parcial, obrigatoria: false })] }));

      const texto = tela.documento('Comprovante de renda').textContent;
      expect(texto).toContain('Situação da entrega: ');
      expect(texto).toContain(esperado);
    },
  );

  it('o documento obrigatório não leva ressalva, entregue ou não', async () => {
    const semArquivo = item({ exigencia: { id: 'x2', nome: 'Laudo' }, situacao: NAO_ENTREGUE });

    await tela.abrir(cadastroAberto({ itens: [item({}), semArquivo] }));

    expect(tela.texto()).toContain('Não apresentado');
    expect(tela.texto()).not.toContain('facultativo');
  });

  it('avisa, só no documento afetado, que o vínculo da pessoa não foi verificado', async () => {
    const semVinculo = item({
      itemId: 'i9',
      exigencia: { id: 'x9', nome: 'Comprovante de vínculo' },
      indefinida: true,
      vinculoNaoVerificado: true,
    });

    await tela.abrir(cadastroAberto({ itens: [RENDA, semVinculo] }));

    expect(tela.documento('Comprovante de vínculo').textContent).toContain(
      AVISO_DE_VINCULO_NAO_VERIFICADO,
    );
    expect(tela.documento('Comprovante de renda').textContent).not.toContain('não foi verificado');
  });

  it('não lista os documentos quando a área de ação os mostra', async () => {
    tela.fixture.componentRef.setInput('documentosNaAcao', true);

    await tela.abrir();

    expect(tela.todos('sel-documentos-do-cadastro')).toHaveLength(0);
    expect(tela.texto()).toContain('Ampla concorrência');
  });

  it('a ação concluída é avisada, recebe o foco e relê o cadastro', async () => {
    await tela.abrir();

    leitura().concluirAcao('Ação concluída.');
    await tela.assentar();
    await tela.responder(cadastroAberto(), '"2"');

    expect(tela.um('ui-alert').textContent).toContain('Ação concluída.');
    expect(document.activeElement?.textContent).toContain('Ação concluída.');
    expect(leitura().etag()).toBe('"2"');
  });

  it('relê mesmo com uma leitura em curso, abandonando a que foi pedida antes', async () => {
    await tela.abrir();
    leitura().reler();
    await tela.assentar();
    const anterior = tela.pedidoDoCadastro();

    leitura().reler();
    await tela.assentar();

    expect(anterior.cancelled).toBe(true);
    await tela.responder(cadastroAberto(), '"3"');
    expect(leitura().etag()).toBe('"3"');
  });

  it('o cadastro retirado por uma ação perde os dados e diz o motivo', async () => {
    await tela.abrir();

    leitura().retirar({ titulo: 'Não foi registrado', mensagens: ['Está com outra pessoa.'] });
    await tela.assentar();

    expect(tela.texto()).toContain('Está com outra pessoa.');
    expect(tela.todos('article, ui-valor-em-consulta')).toHaveLength(0);
  });
});
