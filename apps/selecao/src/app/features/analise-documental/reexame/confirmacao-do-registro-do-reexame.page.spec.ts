import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { ReexameAbertoDto } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { ACEITO, NAO_ACEITO, RENDA } from './conclusao-do-reexame.testing';
import {
  CONCLUIDO,
  DOCUMENTO_CONCLUIDO,
  ReexameNaTela,
  URL_DO_REEXAME,
  reenviado,
  reexameAberto,
} from './reexame.testing';

const TEXTO = 'Texto guardado.';
const GRAVADO = 'Conclusão registrada.';
const JA_CONCLUIDO = 'API: o reexame já foi concluído por outra pessoa.';

function gravado(texto = TEXTO): ReexameAbertoDto {
  return reexameAberto({
    situacao: CONCLUIDO,
    concluidoEm: '2027-01-12T15:00:00Z',
    itens: [
      reenviado({
        recusa: null,
        situacaoDoReexame: DOCUMENTO_CONCLUIDO,
        conclusao: {
          resultado: NAO_ACEITO,
          motivo: {
            motivoDeDecisaoId: 'ilegivel',
            codigo: 'ILEGIVEL',
            descricao: 'Motivo ilegivel',
          },
          texto,
          itensDoEdital: [],
        },
      }),
    ],
  });
}

describe('confirmação do registro do reexame', () => {
  let tela: ReexameNaTela | undefined;

  afterEach(() => {
    try {
      tela?.desmontar();
    } finally {
      tela = undefined;
      vi.restoreAllMocks();
    }
  });

  async function abrir(): Promise<ReexameNaTela> {
    tela = await new ReexameNaTela().abrirReexame();
    return tela;
  }

  async function semRespostaESemConsulta(t: ReexameNaTela): Promise<TestRequest> {
    await t.naoAceitar(RENDA, TEXTO);
    await t.clicar('Concluir reexame');
    const post = t.pedidoDaConclusao();
    await t.perderResposta(post);
    t.pedidoDoReexame().error(new ProgressEvent('error'));
    await t.assentar();
    return post;
  }

  it('registro descoberto por «Consultar de novo» esvazia o campo concluído e não prende a saída', async () => {
    const t = await abrir();
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await semRespostaESemConsulta(t);
    await t.clicar('Atualizar reexame');
    await t.relerCom(gravado());
    expect(t.texto()).toContain('O reexame foi atualizado.');

    await t.clicar('Consultar de novo');
    await t.relerCom(gravado());
    await t.relerCom(gravado());

    expect(t.texto()).toContain(GRAVADO);
    expect(t.um('sel-escritos-por-copiar').textContent).not.toContain(TEXTO);
    expect(t.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('consulta do Atualizar que responde durante a releitura não desfaz o registro', async () => {
    const t = await abrir();
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await t.naoAceitar(RENDA, TEXTO);
    await t.clicar('Concluir reexame');
    const post = t.pedidoDaConclusao();
    await t.clicar('Atualizar reexame');
    const [atualizacao] = t.http.match(URL_DO_REEXAME);
    await t.responderConclusao(post);
    const releitura = t.http
      .match(URL_DO_REEXAME)
      .find((pedido) => pedido !== atualizacao) as TestRequest;
    atualizacao.flush(reexameAberto());
    await t.assentar();
    releitura.flush(gravado());
    await t.assentar();

    expect(t.texto()).toContain(GRAVADO);
    expect(t.documento(RENDA).textContent).toContain('Não aceito');
    expect(t.todos('sel-documentos-por-situacao')).toHaveLength(0);
    expect(t.um('sel-escritos-por-copiar').textContent).not.toContain(TEXTO);
    expect(t.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('consulta do Atualizar que responde depois da releitura não desfaz o registro', async () => {
    const t = await abrir();
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await t.naoAceitar(RENDA, TEXTO);
    await t.clicar('Concluir reexame');
    const post = t.pedidoDaConclusao();
    await t.clicar('Atualizar reexame');
    const [atualizacao] = t.http.match(URL_DO_REEXAME);
    await t.responderConclusao(post);
    const releitura = t.http
      .match(URL_DO_REEXAME)
      .find((pedido) => pedido !== atualizacao) as TestRequest;
    releitura.flush(gravado());
    await t.assentar();
    expect(t.texto()).toContain(GRAVADO);
    atualizacao.flush(reexameAberto());
    await t.assentar();

    expect(t.texto()).toContain(GRAVADO);
    expect(t.documento(RENDA).textContent).toContain('Não aceito');
    expect(t.todos('sel-documentos-por-situacao')).toHaveLength(0);
    expect(t.um('sel-escritos-por-copiar').textContent).not.toContain(TEXTO);
    expect(t.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('texto mudado depois de «não registrado» continua no campo quando a consulta confirma o registro', async () => {
    const t = await abrir();
    await t.naoAceitar(RENDA, TEXTO);
    await t.clicar('Concluir reexame');
    const post = t.pedidoDaConclusao();
    await t.perderResposta(post);
    await t.relerCom(reexameAberto());
    await t.relerCom(reexameAberto());

    const area = t.documento(RENDA).querySelector<HTMLTextAreaElement>('textarea');
    await t.escrever(area as HTMLTextAreaElement, 'Texto novo.');
    await t.clicar('Consultar de novo');
    await t.relerCom(gravado());

    const campo = t.documento(RENDA).querySelector<HTMLTextAreaElement>('textarea');
    expect(campo?.value).toBe('Texto novo.');
    await t.relerCom(gravado());
    expect(t.um('sel-escritos-por-copiar').textContent).toContain('Texto novo.');
  });

  it('aceite que chega depois de «Atualizar reexame» esvazia o campo e não prende a saída', async () => {
    const t = await abrir();
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await t.naoAceitar(RENDA, TEXTO);
    await t.clicar('Concluir reexame');
    const post = t.pedidoDaConclusao();
    await t.clicar('Atualizar reexame');
    await t.relerCom(gravado());
    await t.responderConclusao(post);
    await t.relerCom(gravado());

    expect(t.texto()).toContain(GRAVADO);
    expect(t.um('sel-escritos-por-copiar').textContent).not.toContain(TEXTO);
    expect(t.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('escolha sem texto em documento concluído por outra pessoa não prende a saída', async () => {
    const t = await abrir();
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await t.aceitar(RENDA);
    await t.clicar('Concluir reexame');
    await t.recusar(t.pedidoDaConclusao(), 409, {
      code: 'uniplus.selecao.recurso.reexame_ja_concluido',
      detail: JA_CONCLUIDO,
    });
    await t.relerCom(
      reexameAberto({
        situacao: CONCLUIDO,
        concluidoEm: '2027-01-12T15:00:00Z',
        itens: [
          reenviado({
            recusa: null,
            situacaoDoReexame: DOCUMENTO_CONCLUIDO,
            conclusao: { resultado: ACEITO, itensDoEdital: [], dataDeEmissao: '2027-01-10' },
          }),
        ],
      }),
    );

    expect(t.texto()).toContain(JA_CONCLUIDO);
    expect(t.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  });
});
