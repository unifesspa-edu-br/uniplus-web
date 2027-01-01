import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  FormatoPermitidoCodigo,
  RespostaDaConferenciaCodigo,
  ResultadoDaAnaliseCodigo,
  SentidoDoMotivoCodigo,
  type CadastroAbertoDto,
  type ItemDoCadastroDto,
  type ParecerVigenteDto,
  type VotacaoDto,
} from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { DADOS_DA_PESSOA, cadastroDaPessoa } from '../cadastro/dados-da-pessoa.testing';
import { dadosGuardados } from '../cadastro/dados-guardados.testing';
import { CadastroDaVotacaoPage } from './cadastro-da-votacao.page';
import {
  APURADA,
  CADASTRO_EM_VOTACAO,
  TelaDaVotacao,
  VOTACAO_ABERTA,
  comParticipacao,
} from './votacao.testing';

const DIGITADO = 'O comprovante está sem a assinatura.';
const DO_MEU_VOTO = 'O voto registrado diz o bairro onde a pessoa mora.';
const DOS_VOTOS = 'As observações dizem onde a pessoa trabalha.';
const DO_PARECER = 'O parecer registrado diz a renda da família.';
const CONTEUDO_DA_FOTO = 'data:image/jpeg;base64,YWJj';
const NAO_ABRIU = 'Não foi possível abrir este cadastro';
const NAO_VOTOU = 'Não foi possível registrar o voto';
const SEM_ACESSO =
  'Você não tem mais acesso a este cadastro. Volte aos cadastros da banca para continuar.';
const INDISPONIVEL =
  'Este cadastro não está disponível para você. Volte aos cadastros da banca para continuar.';
const COM_OUTRA_PESSOA = {
  code: 'uniplus.selecao.avaliacao.nao_atribuida_a_voce',
  detail: 'O cadastro está com outra pessoa ou voltou para a lista da banca.',
};
const PUBLICADO = {
  code: 'uniplus.selecao.avaliacao.resultado_publicado',
  detail: 'Depois da publicação, não é possível votar.',
};

const COM_MEU_VOTO: VotacaoDto = {
  ...comParticipacao({
    meuVoto: {
      sentido: { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
      marcacoes: [
        { chave: 'c1', resposta: RespostaDaConferenciaCodigo.ATENDIDO, texto: 'Item conferido' },
      ],
      observacao: DO_MEU_VOTO,
    },
  }),
  observacoes: { favoraveis: [DOS_VOTOS], desfavoraveis: [] },
};
const AGUARDA_PARECER = comParticipacao(
  { podeVotar: false, conduz: true, podeRegistrarParecer: true },
  { ...APURADA, observacoes: { favoraveis: [], desfavoraveis: [DOS_VOTOS] } },
);
const PARECER: ParecerVigenteDto = {
  parecerId: 'p1',
  numero: 1,
  resultado: ResultadoDaAnaliseCodigo.INDEFERIDA,
  motivoId: 'ilegivel',
  fundamentacao: DO_PARECER,
  itensDoEdital: ['9.14'],
  itens: [],
  marcacoes: [],
  registradoEm: '2027-02-01T12:00:00Z',
};

function cadastroDoTeste(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  const { itensDeConferencia, atribuidaAMim } = CADASTRO_EM_VOTACAO;
  return cadastroDaPessoa({ itensDeConferencia, atribuidaAMim, ...parcial });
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

describe('o acesso ao cadastro termina na votação', () => {
  let tela: TelaDaVotacao;
  let gravar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    gravar = vi.spyOn(Storage.prototype, 'setItem');
    const confirmacao = { provide: ConfirmacaoDeSaida, useValue: { confirmar: () => false } };
    tela = new TelaDaVotacao([confirmacao]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    tela.desmontar();
  });

  const guardados = (...outros: string[]) =>
    dadosGuardados(tela.fixture.componentRef, [...DADOS_DA_PESSOA, ...outros]);
  const pedidoDe = (fim: string) => tela.http.expectOne(`${URL_DO_CADASTRO}${fim}`);
  const observacao = () => tela.um<HTMLTextAreaElement>('sel-formulario-do-voto textarea');
  const doParecer = <E extends Element>(seletor: string) =>
    tela.um<E>(`sel-formulario-do-parecer-final ${seletor}`);

  async function escolher(seletor: string): Promise<void> {
    tela.um<HTMLInputElement>(seletor).click();
    await tela.assentar();
  }

  async function prepararVoto(): Promise<void> {
    await tela.abrirCom(COM_MEU_VOTO, cadastroDoTeste());
    await tela.escrever(observacao(), DIGITADO);
    expect(guardados(DOS_VOTOS)).toEqual([...DADOS_DA_PESSOA, DOS_VOTOS]);
  }

  async function recusarVotacao(): Promise<void> {
    await tela.clicar('Atualizar votação');
    await tela.recusar(tela.pedidoDaVotacao(), 404, {});
  }

  async function recusarVoto(): Promise<void> {
    await escolher('sel-formulario-do-voto input[value="DESFAVORAVEL"]');
    await tela.clicar('Alterar voto');
    await tela.recusar(pedidoDe('/votos'), 409, {
      code: 'uniplus.selecao.avaliacao.nao_atribuida_a_voce',
    });
  }

  async function recusarCpf(): Promise<void> {
    await tela.clicar('Mostrar CPF');
    await tela.recusar(pedidoDe('/cpf/revelacao'), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 403, {});
  }

  /** A permissão negada na ação: a consulta que confere o acesso também recusa. */
  async function negarOAcesso(recusarAAcao: () => Promise<void>): Promise<void> {
    await recusarAAcao();
    await tela.recusar(tela.pedidoDoCadastro(), 403, NEGADO);
  }

  function esperarRetirada(...outros: string[]): void {
    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(1);
    expect(
      tela.todos('article, sel-decisao-registrada, input, textarea, select, img, dialog[open]'),
    ).toHaveLength(0);
    expect(guardados(DOS_VOTOS, DO_PARECER, ...outros)).toEqual([]);
    expect(tela.texto()).not.toContain(DO_MEU_VOTO);
    expect(gravar).not.toHaveBeenCalled();
  }

  it.each([
    ['a leitura da votação é recusada', recusarVotacao],
    ['o voto é recusado', recusarVoto],
    ['o CPF é recusado', recusarCpf],
  ])('descarta os dados quando %s e conserva a observação', async (_caso, terminar) => {
    await prepararVoto();

    await terminar();

    esperarRetirada();
    expect(tela.um('sel-escritos-nao-enviados').textContent).toContain(DIGITADO);
  });

  it('a observação só registrada antes não fica para copiar', async () => {
    await tela.abrirCom(COM_MEU_VOTO, cadastroDoTeste());
    await escolher('sel-formulario-do-voto input[value="DESFAVORAVEL"]');

    await recusarVotacao();

    esperarRetirada();
    expect(tela.texto()).not.toContain('O que você fez e não foi gravado');
  });

  async function prepararParecer(): Promise<void> {
    await tela.abrirCom(AGUARDA_PARECER, cadastroDoTeste({ parecerVigente: PARECER }));
    const itens = doParecer<HTMLInputElement>('ui-campo-de-etiquetas input');
    await tela.escrever(itens, '7.3');
  }

  it('do parecer final fica só o que a pessoa alterou', async () => {
    await prepararParecer();

    await recusarCpf();

    esperarRetirada();
    expect(tela.texto()).toContain('Itens do edital: 9.14; 7.3');
  });

  it('descarta os dados quando o registro do parecer final é recusado', async () => {
    await prepararParecer();
    await tela.escrever(doParecer<HTMLTextAreaElement>('textarea'), DIGITADO);

    await tela.clicar('Corrigir parecer');
    await tela.recusar(pedidoDe('/pareceres-da-votacao'), 404, {});

    esperarRetirada();
    expect(tela.texto()).toContain(DIGITADO);
  });

  async function abrirComAFotoAmpliada(): Promise<void> {
    vi.stubGlobal('fetch', async () => new Response('abc'));
    await tela.abrirCom(AGUARDA_PARECER, cadastroDoTeste({ itens: [FOTO] }));
    pedidoDe('/arquivos/f0/acesso?forma=PARA_VER').flush({ url: 'https://f0.invalid' });
    await vi.waitFor(async () => {
      await tela.assentar();
      expect(tela.todos('sel-fotos-do-parecer .sel-foto')).toHaveLength(1);
    });
    await escolher('sel-fotos-do-parecer .sel-foto');
  }

  it('descarta a foto ampliada', async () => {
    await abrirComAFotoAmpliada();
    expect(guardados(CONTEUDO_DA_FOTO)).toContain(CONTEUDO_DA_FOTO);

    await recusarCpf();

    esperarRetirada(CONTEUDO_DA_FOTO);
  });

  it('a foto que chega depois do fim do acesso não é buscada', async () => {
    const buscar = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', buscar);
    await tela.abrirCom(AGUARDA_PARECER, cadastroDoTeste({ itens: [FOTO] }));
    const atrasado = pedidoDe('/arquivos/f0/acesso?forma=PARA_VER');
    await recusarCpf();

    atrasado.flush({ url: 'https://f0.invalid' });
    await tela.assentar();

    expect(buscar).not.toHaveBeenCalled();
    esperarRetirada(CONTEUDO_DA_FOTO);
  });

  async function pedirETerminar(botao: string, fim: string): Promise<TestRequest> {
    await prepararVoto();
    await escolher('sel-formulario-do-voto input[value="DESFAVORAVEL"]');
    await tela.clicar(botao);
    const atrasado = pedidoDe(fim);
    await recusarCpf();
    return atrasado;
  }

  it('o voto aceito depois do fim do acesso não lê o cadastro nem a votação', async () => {
    const atrasado = await pedirETerminar('Alterar voto', '/votos');

    atrasado.flush({ votoId: 'v1' }, { status: 201, statusText: 'Created' });
    await tela.assentar();

    tela.http.expectNone(() => true);
    esperarRetirada();
  });

  it('a votação em leitura no fim do acesso é abandonada', async () => {
    await prepararVoto();
    await tela.clicar('Atualizar votação');
    const emLeitura = tela.pedidoDaVotacao();

    await recusarCpf();

    expect(emLeitura.cancelled).toBe(true);
    esperarRetirada();
  });

  it('a falha de rede no envio do voto não encerra o acesso', async () => {
    await prepararVoto();
    await escolher('sel-formulario-do-voto input[value="DESFAVORAVEL"]');
    await tela.clicar('Alterar voto');

    pedidoDe('/votos').error(new ProgressEvent('error'));
    await tela.assentar();
    await tela.recusar(tela.pedidoDaVotacao(), 500, {});

    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(0);
    expect(guardados()).toEqual(DADOS_DA_PESSOA);
    expect(observacao().value).toBe(DIGITADO);
  });

  it('ao voltar ao cadastro, consulta de novo o cadastro e a votação', async () => {
    await prepararVoto();
    await recusarVotacao();
    tela.fixture.destroy();

    const volta = TestBed.createComponent(CadastroDaVotacaoPage);
    volta.detectChanges();
    await esperarUmTurno();
    TestBed.tick();

    tela.pedidoDaVotacao();
    tela.pedidoDoCadastro();
    const antes = [...DADOS_DA_PESSOA, DIGITADO, DOS_VOTOS];
    expect(dadosGuardados(volta.componentRef, antes)).toEqual([]);
    volta.destroy();
  });

  const NEGADO = { code: 'uniplus.auth.acesso_negado', detail: 'Acesso negado' };

  async function recusarOEnvioDoVoto(status: number, corpo: object): Promise<void> {
    await prepararVoto();
    await escolher('sel-formulario-do-voto input[value="DESFAVORAVEL"]');
    await tela.clicar('Alterar voto');
    await tela.recusar(pedidoDe('/votos'), status, corpo);
  }

  async function recusarOEncerramento(): Promise<void> {
    await tela.abrirCom(comParticipacao({ conduz: true, podeEncerrar: true }), cadastroDoTeste());
    await tela.clicar('Encerrar votação');
    tela.um<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]').click();
    await tela.assentar();
    await tela.recusar(pedidoDe('/encerramentos'), 403, NEGADO);
  }

  async function recusarOParecerFinal(): Promise<void> {
    await prepararParecer();
    await tela.escrever(doParecer<HTMLTextAreaElement>('textarea'), DIGITADO);
    await tela.clicar('Corrigir parecer');
    await tela.recusar(pedidoDe('/pareceres-da-votacao'), 404, {});
  }

  async function recusarAFoto(): Promise<void> {
    await tela.abrirCom(AGUARDA_PARECER, cadastroDoTeste({ itens: [FOTO] }));
    await tela.recusar(pedidoDe('/arquivos/f0/acesso?forma=PARA_VER'), 403, NEGADO);
  }

  it.each([
    [
      'a leitura da votação é recusada',
      async () => prepararVoto().then(recusarVotacao),
      [NAO_ABRIU, INDISPONIVEL],
    ],
    [
      'o voto é recusado porque o cadastro está com outra pessoa',
      () => recusarOEnvioDoVoto(409, COM_OUTRA_PESSOA),
      [NAO_VOTOU, SEM_ACESSO, COM_OUTRA_PESSOA.detail],
    ],
    [
      'o voto e a leitura são negados',
      () => negarOAcesso(() => recusarOEnvioDoVoto(403, NEGADO)),
      [NAO_VOTOU, SEM_ACESSO],
    ],
    [
      'o voto chega depois do resultado publicado',
      () => recusarOEnvioDoVoto(409, PUBLICADO),
      [NAO_VOTOU, 'O resultado foi publicado, e este cadastro não recebe mais alterações.'],
    ],
    [
      'o encerramento e a leitura são negados',
      () => negarOAcesso(recusarOEncerramento),
      ['Não foi possível encerrar a votação', SEM_ACESSO],
    ],
    [
      'o parecer final é recusado',
      recusarOParecerFinal,
      ['Não foi possível registrar o parecer', INDISPONIVEL],
    ],
    [
      'a foto e a leitura são negadas',
      () => negarOAcesso(recusarAFoto),
      ['Seu acesso a este cadastro terminou', SEM_ACESSO],
    ],
  ])('diz o que houve e leva o foco à mensagem quando %s', async (_caso, terminar, linhas) => {
    await terminar();

    const mensagem = tela.um('sel-cadastro-retirado');
    const lidas = Array.from(mensagem.querySelectorAll('p'), (linha) => linha.textContent?.trim());
    expect(lidas).toEqual(linhas);
    expect(document.activeElement).toBe(mensagem);
    expect(mensagem.querySelector('[role="alert"]')).not.toBeNull();
    expect(DADOS_DA_PESSOA.filter((dado) => mensagem.textContent?.includes(dado))).toEqual([]);
  });

  it('a falha ao tentar ler de novo que vira recusa leva o foco à mensagem', async () => {
    await tela.assentar();
    tela.pedidoDaVotacao().flush(VOTACAO_ABERTA);
    await tela.recusar(tela.pedidoDoCadastro(), 503, {});

    await tela.clicar('Tentar novamente');
    await tela.recusar(tela.pedidoDoCadastro(), 404, {});
    await esperarUmTurno();

    expect(document.activeElement).toBe(tela.um('sel-cadastro-retirado'));
  });
});
