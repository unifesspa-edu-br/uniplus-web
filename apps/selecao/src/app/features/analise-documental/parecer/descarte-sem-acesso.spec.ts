import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  SituacaoDoCadastroCodigo,
  type CadastroAbertoDto,
  type ParecerVigenteDto,
} from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CadastroDaBancaPage } from '../cadastro/cadastro-da-banca.page';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { DADOS_DA_PESSOA, cadastroDaPessoa } from '../cadastro/dados-da-pessoa.testing';
import { dadosGuardados } from '../cadastro/dados-guardados.testing';
import { PARECER, ParecerNaTela, cadastroAberto } from './parecer.testing';

const ABRIR = 'Abrir Arquivo 1 de Comprovante de renda (abre em nova aba)';
const DIGITADO = 'O comprovante está sem a assinatura.';
const REGISTRADO_ANTES = 'O registro diz o bairro onde a pessoa mora.';
const CPF_REVELADO = '999.999.999-99';
const NAO_ABRIU = 'Não foi possível abrir este cadastro';
const SAIU = 'Este cadastro saiu da tela';
const NAO_REGISTRADO = 'O parecer não foi registrado';
const TERMINOU = 'Seu acesso a este cadastro terminou';
const SEM_ACESSO =
  'Você não tem mais acesso a este cadastro. Volte aos cadastros da banca para continuar.';
const INDISPONIVEL =
  'Este cadastro não está disponível para você. Volte aos cadastros da banca para continuar.';
const INSCRITO = 'Você tem inscrição neste processo e, por isso, não pode atuar nesta banca.';
const RESULTADO_PUBLICADO =
  'O resultado foi publicado, e este cadastro não recebe mais alterações.';
const COM_OUTRA_PESSOA = {
  code: 'uniplus.selecao.avaliacao.nao_atribuida_a_voce',
  detail: 'O cadastro está com outra pessoa ou voltou para a lista da banca.',
};
const PUBLICADO = {
  code: 'uniplus.selecao.avaliacao.resultado_publicado',
  detail: 'Depois da publicação, não é possível registrar ou alterar o parecer.',
};

function parecerRegistrado(): ParecerVigenteDto {
  const [naoAceito, aceito] = PARECER.itens;
  return { ...PARECER, itens: [{ ...naoAceito, texto: REGISTRADO_ANTES }, aceito] };
}

function cadastroDoTeste(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  return cadastroAberto({ ...cadastroDaPessoa(), ...parcial });
}

function abaFalsa() {
  return { opener: window, location: { href: '' }, close: vi.fn() };
}

describe('o acesso ao cadastro termina na análise documental', () => {
  let tela: ParecerNaTela;
  let aba: ReturnType<typeof abaFalsa>;
  let gravar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    aba = abaFalsa();
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    gravar = vi.spyOn(Storage.prototype, 'setItem');
    tela = new ParecerNaTela();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  const guardados = () => dadosGuardados(tela.fixture.componentRef, DADOS_DA_PESSOA);
  const pedidoDe = (fim: string) => tela.http.expectOne((pedido) => pedido.url.endsWith(fim));
  const acesso = () => pedidoDe('/acesso');

  async function recusarArquivo(): Promise<void> {
    await tela.clicar(ABRIR);
    await tela.recusar(acesso(), 404, { code: 'uniplus.selecao.avaliacao.nao_encontrada' });
  }

  async function recusarParecer(): Promise<void> {
    await tela.registrar();
    await tela.recusar(tela.pedidoDoParecer(), 409, {
      code: 'uniplus.selecao.avaliacao.nao_atribuida_a_voce',
    });
  }

  async function recusarCpf(): Promise<void> {
    await tela.clicar('Mostrar CPF');
    await tela.recusar(pedidoDe('/cpf/revelacao'), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 403, {});
  }

  async function registrarERecusarALeitura(): Promise<void> {
    await tela.registrar();
    tela.pedidoDoParecer().flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.recusar(tela.pedidoDoCadastro(), 404, {});
  }

  async function preencher(): Promise<void> {
    await tela.abrir(cadastroDoTeste());
    await tela.naoAceitar('Comprovante de renda', DIGITADO);
    await tela.decidir('Documento de identidade', 'Aceito');
    expect(guardados()).toEqual(DADOS_DA_PESSOA);
  }

  function esperarRetirada(): void {
    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(1);
    expect(
      tela.todos('article, sel-decisao-registrada, input, textarea, select, dialog[open]'),
    ).toHaveLength(0);
    expect(guardados()).toEqual([]);
    expect(gravar).not.toHaveBeenCalled();
  }

  it.each([
    ['o parecer é recusado', recusarParecer],
    ['o arquivo é recusado', recusarArquivo],
    ['o CPF é recusado', recusarCpf],
  ])('descarta os dados quando %s e conserva o digitado', async (_caso, terminar) => {
    await preencher();

    await terminar();

    esperarRetirada();
    expect(tela.um('sel-texto-nao-registrado').textContent).toContain(DIGITADO);
  });

  it('descarta os dados quando a leitura depois de uma ação é recusada', async () => {
    await preencher();

    await registrarERecusarALeitura();

    esperarRetirada();
  });

  it('para copiar fica só o que a pessoa alterou, sem o texto já registrado', async () => {
    await tela.abrir(cadastroDoTeste({ parecerVigente: parecerRegistrado() }));
    const cartao = tela.documento('Comprovante de renda');
    const itens = cartao.querySelector('ui-campo-de-etiquetas input') as HTMLInputElement;
    await tela.escrever(itens, '7.3');

    await recusarArquivo();

    expect(tela.um('sel-texto-nao-registrado').textContent).toContain('7.3');
    expect(dadosGuardados(tela.fixture.componentRef, [REGISTRADO_ANTES])).toEqual([]);
    expect(guardados()).toEqual([]);
  });

  it('descarta os dados com o diálogo de devolução aberto', async () => {
    await tela.abrir(
      cadastroDoTeste({ podeDevolver: true, situacao: SituacaoDoCadastroCodigo.CONCLUIDA }),
    );
    await tela.clicar('Devolver para nova análise');

    await recusarCpf();

    esperarRetirada();
  });

  async function pedirETerminar(botao: string, fim: string): Promise<TestRequest> {
    await preencher();
    await tela.clicar(botao);
    const atrasado = pedidoDe(fim);
    if (botao === ABRIR) await recusarCpf();
    else await recusarArquivo();
    return atrasado;
  }

  it('o parecer aceito depois do fim do acesso não lê o cadastro de novo', async () => {
    const atrasado = await pedirETerminar('Registrar parecer', '/pareceres');

    atrasado.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();

    tela.http.expectNone(URL_DO_CADASTRO);
    esperarRetirada();
  });

  it('a devolução aceita depois do fim do acesso não lê o cadastro de novo', async () => {
    await tela.abrir(
      cadastroDoTeste({ podeDevolver: true, situacao: SituacaoDoCadastroCodigo.CONCLUIDA }),
    );
    await tela.clicar('Devolver para nova análise');
    await tela.escrever(tela.um('sel-devolver-cadastro-dialog textarea'), 'Conferir de novo.');
    await tela.clicar('Confirmar devolução');
    const atrasado = pedidoDe('/devolucoes');
    await recusarCpf();

    atrasado.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();

    tela.http.expectNone(URL_DO_CADASTRO);
    esperarRetirada();
  });

  it('o CPF que chega depois do fim do acesso não entra na página', async () => {
    const atrasado = await pedirETerminar('Mostrar CPF', '/cpf/revelacao');

    atrasado.flush({ dadoCodigo: 'CPF', valor: CPF_REVELADO });
    await tela.assentar();

    expect(tela.texto()).not.toContain(CPF_REVELADO);
    expect(dadosGuardados(tela.fixture.componentRef, [CPF_REVELADO])).toEqual([]);
    esperarRetirada();
  });

  it('o arquivo que chega depois do fim do acesso não é aberto', async () => {
    const atrasado = await pedirETerminar(ABRIR, '/acesso');

    atrasado.flush({ url: 'https://armazenamento.invalid/q1', expiraEm: '' });
    await tela.assentar();

    expect(aba.location.href).toBe('');
    expect(aba.close).toHaveBeenCalled();
    esperarRetirada();
  });

  it.each([
    ['o envio do parecer', 'Registrar parecer', '/pareceres'],
    ['a revelação do CPF', 'Mostrar CPF', '/cpf/revelacao'],
    ['a abertura do arquivo', ABRIR, '/acesso'],
  ])('a falha de rede n%s não encerra o acesso', async (_acao, botao, fim) => {
    await preencher();
    await tela.clicar(botao);

    pedidoDe(fim).error(new ProgressEvent('error'));
    await tela.assentar();
    // Sem resposta do parecer, a tela consulta o cadastro, e a consulta também fica sem rede.
    if (fim === '/pareceres') tela.pedidoDoCadastro().error(new ProgressEvent('error'));
    await tela.assentar();

    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(0);
    expect(guardados()).toEqual(DADOS_DA_PESSOA);
    expect(tela.documento('Comprovante de renda').querySelector('textarea')?.value).toBe(DIGITADO);
  });

  it('ao voltar ao cadastro, consulta de novo e não reaproveita o que foi lido', async () => {
    await preencher();
    await recusarArquivo();
    tela.fixture.destroy();

    const volta = TestBed.createComponent(CadastroDaBancaPage);
    volta.detectChanges();
    await esperarUmTurno();
    TestBed.tick();

    tela.http.expectOne(URL_DO_CADASTRO);
    expect(dadosGuardados(volta.componentRef, [...DADOS_DA_PESSOA, DIGITADO])).toEqual([]);
    volta.destroy();
  });

  const NAO_ENCONTRADO = {
    code: 'uniplus.selecao.avaliacao.nao_encontrada',
    detail: 'O cadastro informado não foi encontrado nesta banca.',
  };
  const NEGADO = { code: 'uniplus.auth.acesso_negado', detail: 'Acesso negado' };

  async function recusarALeitura(status: number, corpo: object): Promise<void> {
    await tela.assentar();
    await tela.recusar(tela.pedidoDoCadastro(), status, corpo);
  }

  async function recusarORegistro(status: number, corpo: object): Promise<void> {
    await preencher();
    await tela.registrar();
    await tela.recusar(tela.pedidoDoParecer(), status, corpo);
  }

  async function recusarARevelacao(status: number, corpo: object): Promise<void> {
    await preencher();
    await tela.clicar('Mostrar CPF');
    await tela.recusar(pedidoDe('/cpf/revelacao'), status, corpo);
  }

  /** A permissão negada na ação: a consulta que confere o acesso também recusa. */
  async function negarOAcesso(recusarAAcao: () => Promise<void>): Promise<void> {
    await recusarAAcao();
    await recusarALeitura(403, NEGADO);
  }

  async function recusarADevolucao(): Promise<void> {
    await tela.abrir(
      cadastroDoTeste({ podeDevolver: true, situacao: SituacaoDoCadastroCodigo.CONCLUIDA }),
    );
    await tela.clicar('Devolver para nova análise');
    await tela.escrever(tela.um('sel-devolver-cadastro-dialog textarea'), 'Conferir de novo.');
    await tela.clicar('Confirmar devolução');
    await tela.recusar(pedidoDe('/devolucoes'), 409, COM_OUTRA_PESSOA);
    await tela.recusar(tela.pedidoDoCadastro(), 404, NAO_ENCONTRADO);
  }

  it.each([
    ['a primeira leitura é recusada', () => recusarALeitura(403, NEGADO), [NAO_ABRIU, SEM_ACESSO]],
    [
      'a primeira leitura não encontra o cadastro',
      () => recusarALeitura(404, NAO_ENCONTRADO),
      [NAO_ABRIU, INDISPONIVEL],
    ],
    [
      'quem tem inscrição no processo é recusado',
      () => recusarALeitura(403, { code: 'uniplus.auth.impedido_por_inscricao_no_processo' }),
      [NAO_ABRIU, INSCRITO],
    ],
    [
      'a leitura depois de uma ação é recusada',
      async () => preencher().then(registrarERecusarALeitura),
      [NAO_ABRIU, INDISPONIVEL],
    ],
    [
      'o registro do parecer é recusado porque o cadastro está com outra pessoa',
      () => recusarORegistro(409, COM_OUTRA_PESSOA),
      [NAO_REGISTRADO, SEM_ACESSO, COM_OUTRA_PESSOA.detail],
    ],
    [
      'o registro do parecer e a leitura são negados',
      () => negarOAcesso(() => recusarORegistro(403, NEGADO)),
      [NAO_REGISTRADO, SEM_ACESSO],
    ],
    [
      'o registro do parecer chega depois do resultado publicado',
      () => recusarORegistro(409, PUBLICADO),
      [NAO_REGISTRADO, RESULTADO_PUBLICADO],
    ],
    ['o arquivo é recusado', async () => preencher().then(recusarArquivo), [SAIU, INDISPONIVEL]],
    [
      'o CPF e a leitura são negados',
      () => negarOAcesso(() => recusarARevelacao(403, NEGADO)),
      [TERMINOU, SEM_ACESSO],
    ],
    [
      'o CPF responde que o cadastro não foi encontrado',
      () => recusarARevelacao(404, NAO_ENCONTRADO),
      [SAIU, INDISPONIVEL],
    ],
    [
      'a devolução é recusada porque o cadastro está com outra pessoa',
      recusarADevolucao,
      [NAO_ABRIU, INDISPONIVEL],
    ],
  ])('diz o que houve e leva o foco à mensagem quando %s', async (_caso, terminar, linhas) => {
    await terminar();

    const mensagem = tela.um('sel-cadastro-retirado');
    const lidas = Array.from(mensagem.querySelectorAll('p'), (linha) => linha.textContent?.trim());
    expect(lidas).toEqual(linhas);
    expect(document.activeElement).toBe(mensagem);
    expect(mensagem.querySelector('[role="alert"]')).not.toBeNull();
    expect(DADOS_DA_PESSOA.filter((dado) => mensagem.textContent?.includes(dado))).toEqual([]);
    expect(guardados()).toEqual([]);
  });
});
