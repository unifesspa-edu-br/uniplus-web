import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RENDA, item } from '../cadastro/cadastro.testing';
import { ParecerNaTela, cadastroAberto } from './parecer.testing';

const REGISTRADO = {
  avaliacaoId: 'a1',
  parecerId: 'r1',
  numero: 1,
  registradoEm: '2027-02-05T12:00:00Z',
  situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
};
const MUDOU = { code: 'uniplus.selecao.avaliacao.precondicao_falhou' };
const CERTIDAO = item({ itemId: 'i3', exigencia: { id: 'x3', nome: 'Certidão' } });
const HISTORICO = item({ itemId: 'i4', exigencia: { id: 'x4', nome: 'Histórico' } });

describe('mudança nos documentos durante a análise', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => {
    tela.desmontar();
  });

  async function perderODocumentoDeIdentidade(): Promise<void> {
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda', 'Falta o verso.');
    await tela.naoAceitar('Documento de identidade', 'Foto ilegível.');
    await tela.registrar();
    await tela.recusar(tela.pedidoDoParecer(), 412, MUDOU);
    await tela.responder(cadastroAberto({ itens: [RENDA, CERTIDAO] }), '"2"');
  }

  it('uma segunda mudança não apaga o texto do documento que saiu na primeira', async () => {
    await perderODocumentoDeIdentidade();
    await tela.decidir('Certidão', 'Aceito');
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 412, MUDOU);
    await tela.responder(cadastroAberto({ itens: [RENDA, CERTIDAO, HISTORICO] }), '"3"');

    expect(tela.texto()).toContain('Passaram a fazer parte: Certidão; Histórico.');
    expect(tela.texto()).toContain('Saiu do cadastro: Documento de identidade, Integrante 1.');
    expect(tela.texto()).toContain('Foto ilegível.');
  });

  it('registrado o parecer dos que ficaram, o texto do que saiu segue como não enviado', async () => {
    await perderODocumentoDeIdentidade();
    await tela.decidir('Certidão', 'Aceito');
    await tela.registrar();

    tela.pedidoDoParecer().flush(REGISTRADO, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(
      cadastroAberto({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA, itens: [RENDA, CERTIDAO] }),
    );

    expect(tela.texto()).toContain('Foto ilegível.');
    expect(tela.texto()).not.toContain('Passaram a fazer parte');
  });
});
