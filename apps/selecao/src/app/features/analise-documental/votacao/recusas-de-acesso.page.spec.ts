import { convertToParamMap, type ParamMap } from '@angular/router';
import { FormatoPermitidoCodigo, type ItemDoCadastroDto } from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { DADOS_DA_PESSOA, cadastroDaPessoa } from '../cadastro/dados-da-pessoa.testing';
import { dadosGuardados } from '../cadastro/dados-guardados.testing';
import { APURADA, CADASTRO_EM_VOTACAO, TelaDaVotacao, comParticipacao } from './votacao.testing';

const DIGITADO = 'O comprovante está sem a assinatura.';
const ENDERECO = 'https://armazenamento.invalid/f0';
const NAO_VOTOU = 'Não foi possível registrar o voto';
const SEM_CONFIRMACAO = 'Não foi possível confirmar o registro';
const INSCRITO = 'Você tem inscrição neste processo e, por isso, não pode atuar nesta banca.';
const SEM_PERMISSAO = 'Você não tem permissão para esta ação.';
const AFIRMA_QUE_NAO_GRAVOU = /não foi (registrad|gravad|enviad)/i;
const NEGADO = { code: 'uniplus.auth.acesso_negado', detail: 'Acesso negado' };
const PUBLICADO = { code: 'uniplus.selecao.avaliacao.resultado_publicado' };
const PARAMETROS = { id: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b', avaliacaoId: 'a1' };

const AGUARDA_PARECER = comParticipacao(
  { podeVotar: false, conduz: true, podeRegistrarParecer: true },
  APURADA,
);
const PODE_ENCERRAR = comParticipacao({ conduz: true, podeEncerrar: true });

function cadastroDoTeste() {
  const { itensDeConferencia, atribuidaAMim } = CADASTRO_EM_VOTACAO;
  return cadastroDaPessoa({ itensDeConferencia, atribuidaAMim });
}

const FOTO: ItemDoCadastroDto = {
  ...(cadastroDaPessoa().itens?.[0] as ItemDoCadastroDto),
  formatosAceitos: [FormatoPermitidoCodigo.JPEG],
  arquivos: [
    {
      arquivoId: 'f0',
      rotulo: 'imagem.jpg',
      formato: { codigo: FormatoPermitidoCodigo.JPEG, rotulo: 'JPEG' },
      tamanhoBytes: 3,
    },
  ],
};

describe('recusas no cadastro da votação', () => {
  let tela: TelaDaVotacao;
  let rota: BehaviorSubject<ParamMap>;

  beforeEach(() => {
    rota = new BehaviorSubject(convertToParamMap(PARAMETROS));
    const confirmacao = { provide: ConfirmacaoDeSaida, useValue: { confirmar: () => true } };
    tela = new TelaDaVotacao([confirmacao], rota);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    tela.desmontar();
  });

  const guardados = (dados = DADOS_DA_PESSOA) => dadosGuardados(tela.fixture.componentRef, dados);
  const pedidoDe = (fim: string) => tela.http.expectOne(`${URL_DO_CADASTRO}${fim}`);
  const acessoAFoto = () => pedidoDe('/arquivos/f0/acesso?forma=PARA_VER');

  async function marcar(seletor: string): Promise<void> {
    tela.um<HTMLInputElement>(seletor).click();
    await tela.assentar();
  }

  async function enviarOVoto(votacao = comParticipacao({})): Promise<void> {
    await tela.abrirCom(votacao, cadastroDoTeste());
    await marcar('sel-formulario-do-voto input[value="FAVORAVEL"]');
    await marcar('sel-lista-de-conferencia input[value="ATENDIDO"]');
    await tela.escrever(tela.um('sel-formulario-do-voto textarea'), DIGITADO);
    await tela.clicar('Registrar voto');
  }

  async function recusarOVoto(status: number, corpo: object): Promise<void> {
    await enviarOVoto();
    await tela.recusar(pedidoDe('/votos'), status, corpo);
  }

  async function recusarOEncerramento(status: number, corpo: object): Promise<void> {
    await tela.abrirCom(PODE_ENCERRAR, cadastroDoTeste());
    await tela.clicar('Encerrar votação');
    await marcar('[data-testid="confirm-dialog-confirm"]');
    await tela.recusar(pedidoDe('/encerramentos'), status, corpo);
  }

  async function recusarOParecerFinal(status: number, corpo: object): Promise<void> {
    await tela.abrirCom(AGUARDA_PARECER, cadastroDoTeste());
    const motivo = tela.um<HTMLSelectElement>('sel-formulario-do-parecer-final select');
    await tela.escolher(motivo, motivo.options[1].value);
    await tela.escrever(tela.um('sel-formulario-do-parecer-final textarea'), DIGITADO);
    await tela.clicar('Registrar parecer');
    await tela.recusar(pedidoDe('/pareceres-da-votacao'), status, corpo);
  }

  it.each([
    ['o voto', recusarOVoto, comParticipacao({})],
    ['o encerramento', recusarOEncerramento, PODE_ENCERRAR],
    ['o parecer final', recusarOParecerFinal, AGUARDA_PARECER],
  ])(
    'com %s negado e o cadastro ainda legível, mantém os dados e o digitado',
    async (_ato, recusar, votacao) => {
      await recusar(403, NEGADO);

      await tela.responder(cadastroDoTeste());
      await tela.responderVotacao(votacao);

      expect(tela.todos('sel-cadastro-retirado')).toHaveLength(0);
      expect(tela.texto()).toContain(SEM_PERMISSAO);
      expect(guardados()).toEqual(DADOS_DA_PESSOA);
    },
  );

  it('com o voto negado e a consulta sem resposta, nada sai', async () => {
    await recusarOVoto(403, NEGADO);

    tela.pedidoDoCadastro().error(new ProgressEvent('error'));
    await tela.assentar();

    expect(tela.um<HTMLTextAreaElement>('sel-formulario-do-voto textarea').value).toBe(DIGITADO);
    expect(tela.texto()).toContain(SEM_PERMISSAO);
    expect(guardados()).toEqual(DADOS_DA_PESSOA);
  });

  it('com o parecer final negado e a consulta recusada, descarta e avisa', async () => {
    await recusarOParecerFinal(403, NEGADO);

    await tela.recusar(tela.pedidoDoCadastro(), 403, NEGADO);

    expect(tela.um('sel-cadastro-retirado').textContent).toContain('registrar o parecer');
    expect(tela.um('sel-escritos-nao-enviados').textContent).toContain(DIGITADO);
    expect(guardados()).toEqual([]);
  });

  it('a quem tem inscrição, o voto recusado descarta sem convidar a voltar', async () => {
    await recusarOVoto(403, { code: 'uniplus.auth.impedido_por_inscricao_no_processo' });

    const linhas = tela.todos('sel-cadastro-retirado p');
    expect(linhas.map((linha) => linha.textContent?.trim())).toEqual([NAO_VOTOU, INSCRITO]);
    expect(guardados()).toEqual([]);
  });

  it('com a foto recusada, os dados ficam enquanto o cadastro puder ser lido', async () => {
    const comFoto = { ...cadastroDoTeste(), itens: [FOTO] };
    await tela.abrirCom(AGUARDA_PARECER, comFoto);
    const antes = guardados();
    await tela.recusar(acessoAFoto(), 403, NEGADO);

    await tela.responder(comFoto);

    expect(tela.um('sel-fotos-do-parecer').textContent).toContain(SEM_PERMISSAO);
    expect(guardados()).toEqual(antes);
  });

  /** A consulta mostra a votação sem o voto, e a tela relê a votação e o cadastro. */
  async function consultarSemOVoto(votacao = comParticipacao({})): Promise<void> {
    await tela.responderVotacao(votacao);
    await tela.responder(cadastroDoTeste());
    await tela.responderVotacao(votacao);
  }

  async function perderAResposta(votacao = comParticipacao({})): Promise<void> {
    await enviarOVoto(votacao);
    pedidoDe('/votos').error(new ProgressEvent('error'));
    await tela.assentar();
  }

  async function repetirSemResposta(): Promise<void> {
    await perderAResposta();
    await consultarSemOVoto();
    await tela.clicar('Registrar voto');
  }

  it('a repetição do voto recusada não afirma que ele deixou de ser registrado', async () => {
    await repetirSemResposta();

    await tela.recusar(pedidoDe('/votos'), 422, { detail: 'Envio não aceito.' });
    await consultarSemOVoto();

    expect(tela.texto()).toContain(SEM_CONFIRMACAO);
    expect(tela.texto()).not.toContain(NAO_VOTOU);
    expect(tela.texto()).not.toMatch(AFIRMA_QUE_NAO_GRAVOU);
  });

  it('com o voto sem resposta, o pedido de encerrar não diz que ele não foi enviado', async () => {
    await perderAResposta(PODE_ENCERRAR);
    await consultarSemOVoto(PODE_ENCERRAR);

    await tela.clicar('Encerrar votação');

    expect(tela.texto()).toContain('pode não ter sido registrado');
    expect(tela.texto()).not.toMatch(AFIRMA_QUE_NAO_GRAVOU);
  });

  it('a repetição que tira o cadastro conserva o texto sem afirmar que ele se perdeu', async () => {
    await repetirSemResposta();

    await tela.recusar(pedidoDe('/votos'), 409, PUBLICADO);
    await tela.responderVotacao(comParticipacao({}));

    expect(tela.um('sel-cadastro-retirado').textContent).toContain(SEM_CONFIRMACAO);
    expect(tela.um('sel-escritos-nao-enviados').textContent).toContain(DIGITADO);
    expect(tela.texto()).not.toMatch(AFIRMA_QUE_NAO_GRAVOU);
  });

  it('o texto conservado some ao abrir outro cadastro e não traz dado da pessoa', async () => {
    await recusarOVoto(409, PUBLICADO);
    expect(tela.um('sel-escritos-nao-enviados').textContent).toContain(DIGITADO);
    expect(guardados()).toEqual([]);

    rota.next(convertToParamMap({ ...PARAMETROS, avaliacaoId: 'a2' }));
    await tela.assentar();
    const outro = URL_DO_CADASTRO.replace(/a1$/, 'a2');
    tela.http.expectOne(`${outro}/votacao`).flush(comParticipacao({}));
    tela.http
      .expectOne(outro)
      .flush({ ...CADASTRO_EM_VOTACAO, avaliacaoId: 'a2' }, { headers: { ETag: '"1"' } });
    await tela.assentar();

    expect(tela.texto()).not.toContain(DIGITADO);
    expect(guardados([DIGITADO])).toEqual([]);
  });

  it('depois do fim do acesso, nenhum endereço de arquivo fica guardado', async () => {
    vi.stubGlobal('fetch', async () => new Response('abc'));
    await tela.abrirCom(AGUARDA_PARECER, { ...cadastroDoTeste(), itens: [FOTO] });
    acessoAFoto().flush({ url: ENDERECO });
    await vi.waitFor(async () => {
      await tela.assentar();
      expect(tela.todos('sel-fotos-do-parecer .sel-foto')).toHaveLength(1);
    });
    expect(guardados([ENDERECO])).toEqual([]);

    await tela.clicar('Mostrar CPF');
    await tela.recusar(pedidoDe('/cpf/revelacao'), 404, {
      code: 'uniplus.selecao.avaliacao.nao_encontrada',
    });

    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(1);
    expect(guardados([ENDERECO])).toEqual([]);
  });
});
