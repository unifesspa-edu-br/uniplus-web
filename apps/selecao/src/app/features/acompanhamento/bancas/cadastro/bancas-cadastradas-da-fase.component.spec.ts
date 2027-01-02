import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import {
  EstadoDaDesignacaoNaBancaCodigo,
  SituacaoDaBancaCodigo,
} from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  BANCA_DA_FASE,
  FASE,
  PROCESSO,
  ROTA_DA_BANCA_DA_FASE,
  composicao,
  designacao,
} from '../bancas.testing';
import { CatalogoDeAtos } from '../../../processo-seletivo/wizard/passos/cronograma/catalogos/catalogo-de-atos.service';
import { assentar, clicar, provedoresDaBanca, recusar, textoDe } from '../dialogos.testing';
import { MudancasNasBancas } from '../mudancas-nas-bancas';
import { BancasCadastradasDaFaseComponent } from './bancas-cadastradas-da-fase.component';
import { LISTA, analiseComBancas, bancaCadastrada } from './cadastro-das-bancas.testing';

const NOME = 'Banca de heteroidentificação 1';

describe('BancasCadastradasDaFaseComponent', () => {
  let fixture: ComponentFixture<BancasCadastradasDaFaseComponent>;
  let http: HttpTestingController;
  let raiz: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        MudancasNasBancas,
        CatalogoDeAtos,
        ...provedoresDaBanca(() => [PERMISSAO.selecao.bancasDesignar]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    raiz.remove();
    http.verify();
  });

  async function montar(analises = [analiseComBancas()]): Promise<void> {
    fixture = TestBed.createComponent(BancasCadastradasDaFaseComponent);
    fixture.componentRef.setInput('processoId', PROCESSO);
    fixture.componentRef.setInput('faseId', FASE);
    fixture.componentRef.setInput('nomeDaFase', 'Habilitação');
    raiz = fixture.nativeElement as HTMLElement;
    document.body.appendChild(raiz);
    fixture.detectChanges();
    TestBed.tick();
    http.expectOne(LISTA).flush({ analises });
    await assentar(fixture);
  }

  const botao = (texto: string) =>
    [...raiz.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(texto));

  it('mostra a análise com a fase no título, as regras do edital e a banca sem nome', async () => {
    await montar();

    expect(raiz.querySelector('h3')?.textContent).toBe(
      'Banca de heteroidentificação — Habilitação',
    );
    expect(textoDe(fixture)).toContain('Composição e forma de decidir');
    expect(textoDe(fixture)).toContain(NOME);
    const resultado = await axe.run(raiz, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });
    expect(resultado.violations).toEqual([]);
  });

  it.each([
    [true, 1],
    [false, 0],
  ])('pede o número da chamada só na fase em chamadas (%s)', async (emChamadas, campos) => {
    const faixa = { iniciaEm: '2027-01-25T12:00:00Z', terminaEm: '2027-01-25T16:00:00Z' };
    const banca = bancaCadastrada({ periodosDeTrabalho: [{ numeroDaChamada: 1, ...faixa }] });
    const analise = { faseOrganizadaEmChamadas: emChamadas, bancas: [banca] };
    await montar([analiseComBancas(analise)]);

    await clicar(fixture, 'Alterar dados');

    const rotulos = [...raiz.querySelectorAll('sel-banca-dialog label')];
    expect(rotulos.filter((r) => r.textContent?.includes('chamada'))).toHaveLength(campos);
  });

  it('separa pelas modalidades as análises de mesmo nome', async () => {
    await montar([
      analiseComBancas(),
      analiseComBancas({ bancaDeclaradaId: 'outra', modalidades: ['LI_PPI'], bancas: [] }),
    ]);

    const titulos = [...raiz.querySelectorAll('h3')].map((titulo) => titulo.textContent);
    expect(titulos[0]).toContain('(LB_PPI)');
    expect(titulos[1]).toContain('(LI_PPI)');
  });

  it('mostra o local do edital, identificado, na banca sem local próprio', async () => {
    const banca = bancaCadastrada({ localDoEdital: 'Sala do edital' });
    await montar([analiseComBancas({ bancas: [banca] })]);

    expect(textoDe(fixture)).toContain('Sala do edital (local do edital)');
  });

  it('mostra o período do cronograma e sinaliza o horário que ficou fora dele', async () => {
    const faixa = { iniciaEm: '2027-02-10T12:00:00Z', terminaEm: '2027-02-10T16:00:00Z' };
    const banca = bancaCadastrada({ periodosDeTrabalho: [{ numeroDaChamada: 1, ...faixa }] });
    const cronograma = { inicioDoPeriodo: '2027-01-25T11:00:00Z', fimDoPeriodo: null };
    const fim = { ...cronograma, fimDoPeriodo: '2027-01-29T21:00:00Z' };
    await montar([analiseComBancas({ ...fim, bancas: [banca] })]);

    expect(textoDe(fixture)).toContain('Período do cronograma: de 25/01/2027 às 08:00');
    const frase = 'Fora do período permitido pelo cronograma: de 25/01/2027 às 08:00';
    expect(textoDe(fixture)).toContain(frase);

    await clicar(fixture, 'Alterar dados');

    const janela = raiz.querySelector('sel-banca-dialog') as HTMLElement;
    expect(janela.querySelector('.periodos__item')?.textContent).toContain(frase);
  });

  it('mostra os segundos do limite do cronograma, quando houver', async () => {
    await montar([analiseComBancas({ inicioDoPeriodo: '2027-01-25T11:00:30Z' })]);

    expect(textoDe(fixture)).toContain('a partir de 25/01/2027 às 08:00:30');
  });

  it('mantém os painéis e o que está aberto neles quando a releitura falha', async () => {
    await montar();
    botao(NOME)?.click();
    TestBed.tick();
    const dados = composicao([designacao({ designacaoId: 'a' })]);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
    await assentar(fixture);
    const aberta = raiz.querySelector('sel-integrantes-da-banca');
    expect(aberta).not.toBeNull();

    TestBed.inject(MudancasNasBancas).registrar(FASE);
    TestBed.tick();
    recusar(http.expectOne(LISTA), 503);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Não foi possível carregar as bancas');
    expect(raiz.querySelector('sel-integrantes-da-banca')).toBe(aberta);
  });

  it('tira os painéis quando a releitura é negada', async () => {
    await montar();

    TestBed.inject(MudancasNasBancas).registrar(FASE);
    TestBed.tick();
    recusar(http.expectOne(LISTA), 403);
    await assentar(fixture);

    expect(raiz.querySelector('sel-analise-das-bancas')).toBeNull();
    expect(textoDe(fixture)).toContain('Acesso negado');
  });

  it('não oferece ação a quem não pode alterar a análise', async () => {
    await montar([analiseComBancas({ podeAlterar: false })]);

    expect(botao('Cadastrar banca')).toBeUndefined();
    expect(botao('Encerrar banca')).toBeUndefined();
  });

  it('cadastra outra banca na análise e relê a fase', async () => {
    await montar();
    await clicar(fixture, 'Cadastrar banca');
    const nome = raiz.querySelector('sel-banca-dialog input') as HTMLInputElement;
    nome.value = 'Banca da tarde';
    nome.dispatchEvent(new Event('input'));
    await assentar(fixture);
    const rodape = [...raiz.querySelectorAll<HTMLButtonElement>('sel-banca-dialog button')];
    rodape.find((b) => b.textContent?.trim() === 'Cadastrar')?.click();
    TestBed.tick();

    http
      .expectOne(`${ROTA_DA_BANCA_DA_FASE}/bancas-cadastradas`)
      .flush({ bancaId: 'nova' }, { status: 201, statusText: 'Created' });
    TestBed.tick();
    await assentar(fixture);
    http.expectOne(LISTA).flush({ analises: [analiseComBancas()] });
    await assentar(fixture);
  });

  it('mostra quem vem de outra banca antes de gravar e manda a origem no cadastro', async () => {
    await montar();
    await clicar(fixture, 'Cadastrar banca');
    const janela = () => raiz.querySelector('sel-banca-dialog') as HTMLElement;
    const nome = janela().querySelector('input') as HTMLInputElement;
    nome.value = 'Banca da tarde';
    nome.dispatchEvent(new Event('input'));
    const origem = janela().querySelector('select') as HTMLSelectElement;
    origem.value = BANCA_DA_FASE;
    origem.dispatchEvent(new Event('change'));
    TestBed.tick();

    // Carla terminou antes da consulta, ainda que não pelo relógio de quem testa.
    const terminou = { designacaoId: 'b', nome: 'Carla Teste', vigenteAte: '2027-02-01T00:00:00Z' };
    const dados = composicao([
      designacao({ designacaoId: 'a' }),
      designacao({ designacaoId: 'c', nome: 'Ana Teste' }),
      designacao(terminou),
    ]);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
    await assentar(fixture);
    const previa = [...janela().querySelectorAll('li')].map((item) => item.textContent);
    expect(previa).toEqual([
      expect.stringContaining('Ana Teste'),
      expect.stringContaining('Betina Teste'),
    ]);
    [...janela().querySelectorAll('button')]
      .find((botao) => botao.textContent?.trim() === 'Cadastrar')
      ?.click();

    const pedido = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/bancas-cadastradas`);
    expect(pedido.request.body).toMatchObject({ copiarComposicaoDe: BANCA_DA_FASE });
    pedido.flush({ bancaId: 'nova' }, { status: 201, statusText: 'Created' });
    TestBed.tick();
    await assentar(fixture);
    const nova = bancaCadastrada({ bancaId: 'nova', numero: 2, nome: 'Banca da tarde' });
    http.expectOne(LISTA).flush({ analises: [analiseComBancas({ bancas: [nova] })] });
    await assentar(fixture);
    botao('Banca da tarde')?.click();
    TestBed.tick();
    const estado = { codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM, rotulo: 'Em montagem' };
    http
      .expectOne(`${ROTA_DA_BANCA_DA_FASE.replace(BANCA_DA_FASE, 'nova')}/composicao`)
      .flush(
        composicao([
          designacao({ designacaoId: 'nova-a', estado }),
          designacao({ designacaoId: 'nova-c', nome: 'Ana Teste', estado }),
        ]),
      );
    await assentar(fixture);
    const linhas = [...raiz.querySelectorAll('[data-banca="nova"] tbody tr')];
    expect(linhas).toHaveLength(2);
    expect(linhas.some((linha) => linha.textContent?.includes('Betina Teste'))).toBe(true);
    expect(linhas.some((linha) => linha.textContent?.includes('Ana Teste'))).toBe(true);
    expect(linhas.every((linha) => linha.textContent?.includes('Em montagem'))).toBe(true);
  });

  it('diz que a duração não foi informada e a pede onde a análise tem entrevista', async () => {
    await montar([analiseComBancas({ temEntrevista: true })]);
    expect(textoDe(fixture)).toContain('não informada');

    await clicar(fixture, 'Informar os dados da entrevista');

    expect(textoDe(fixture)).toContain('Dados da entrevista — Banca de heteroidentificação');
  });

  it.each([
    ['toleranciaDeAtrasoDaPessoaCandidataEmMinutos', 'Tolerância de atraso da pessoa candidata'],
    ['toleranciaDeAtrasoDaBancaEmMinutos', 'Tolerância de atraso da banca'],
    ['antecedenciaMinimaDeAvisoEmHoras', 'Antecedência mínima do aviso ao remarcar'],
  ] as const)('informa a ausência de %s no item correspondente', async (campo, rotulo) => {
    await montar([
      analiseComBancas({
        temEntrevista: true,
        duracaoDaEntrevistaEmMinutos: 30,
        toleranciaDeAtrasoDaPessoaCandidataEmMinutos: 10,
        toleranciaDeAtrasoDaBancaEmMinutos: 10,
        antecedenciaMinimaDeAvisoEmHoras: 24,
        [campo]: null,
      }),
    ]);

    const item = [...raiz.querySelectorAll('p')].find((p) => p.textContent?.includes(rotulo));
    expect(item?.textContent).toContain('não informada');
  });

  it('não fala de entrevista na análise que não a tem', async () => {
    await montar();

    expect(textoDe(fixture)).not.toContain('Duração da entrevista');
  });

  it.each([
    [null, 'Sim'],
    [true, 'Sim'],
    [false, 'Não'],
  ] as const)(
    'mostra a gravação da discussão recebida como %s',
    async (discussaoGravada, exibido) => {
      await montar([analiseComBancas({ temEntrevista: true, discussaoGravada })]);
      expect(textoDe(fixture)).toContain(`Discussão gravada: ${exibido}`);
    },
  );

  it.each([
    [403, 'Acesso negado'],
    [404, 'Bancas não disponíveis'],
  ])(
    'fechada a janela depois de um %i na releitura, o foco vai à recusa',
    async (status, texto) => {
      await montar();
      botao('Encerrar banca')?.focus();
      botao('Encerrar banca')?.click();
      await assentar(fixture);
      await recusarAReleitura(status);

      await clicar(fixture, 'Cancelar');
      await assentar(fixture);

      expect(document.activeElement?.textContent).toContain(texto);
    },
  );

  it('sem janela aberta antes, a recusa da leitura não puxa o foco', async () => {
    await montar();
    const focado = document.activeElement;
    await recusarAReleitura(403);

    expect(textoDe(fixture)).toContain('Acesso negado');
    expect(document.activeElement).toBe(focado);
  });

  async function recusarAReleitura(status: number): Promise<void> {
    TestBed.inject(MudancasNasBancas).registrar(FASE);
    TestBed.tick();
    recusar(http.expectOne(LISTA), status, ['uniplus.autorizacao.permissao_negada']);
    await assentar(fixture);
  }

  it('leva o foco ao título da banca quando ela é encerrada e perde os botões', async () => {
    await montar();
    botao('Encerrar banca')?.focus();
    botao('Encerrar banca')?.click();
    await assentar(fixture);
    [...raiz.querySelectorAll<HTMLButtonElement>('sel-encerrar-banca-dialog button')]
      .find((b) => b.textContent?.trim() === 'Encerrar banca')
      ?.click();
    TestBed.tick();
    http
      .expectOne(`${ROTA_DA_BANCA_DA_FASE}/encerramento`)
      .flush(null, { status: 204, statusText: 'No Content' });
    TestBed.tick();
    await assentar(fixture);

    const encerrada = bancaCadastrada({
      situacao: { codigo: SituacaoDaBancaCodigo.ENCERRADA, rotulo: 'Encerrada' },
    });
    http.expectOne(LISTA).flush({ analises: [analiseComBancas({ bancas: [encerrada] })] });
    await assentar(fixture);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Encerrada');
    expect(document.activeElement?.textContent).toContain(NOME);
  });
});
