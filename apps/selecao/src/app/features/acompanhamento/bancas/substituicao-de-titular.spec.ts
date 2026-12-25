import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import type { SubstituicaoNaBancaDto } from '@uniplus/shared-data/selecao';

import { BancaDoProcessoComponent } from './banca-do-processo.component';
import {
  BANCA_COM_SUPLENTES,
  ROTA_DA_BANCA_DA_FASE,
  composicao,
  substituicao,
} from './bancas.testing';
import {
  abrirBanca,
  assentar,
  clicar,
  escolher,
  escrever,
  provedoresDaBanca,
  recusar,
  textoDe,
} from './dialogos.testing';
import { violacoesDeAcessibilidade } from './incluir-integrante-dialog.testing';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/substituicoes`;
const ROTA_DA_LEITURA = `${ROTA_DA_BANCA_DA_FASE}/composicao`;
const ROTA_DO_FIM = `${ROTA}/presidencia/antecipacao-do-fim`;

const DA_PRESIDENCIA = substituicao('presidencia', 'marlene', 'diogo');
const NO_LUGAR_DO_VICE = substituicao('vice', 'diogo', 'isabella');
const AVISO = 'Falta registrar quem ocupa o lugar do vice.';

const lida = (...substituicoes: readonly SubstituicaoNaBancaDto[]) =>
  composicao(BANCA_COM_SUPLENTES, substituicoes);

describe('BancaDoProcessoComponent — substituição de titulares', () => {
  let fixture: ComponentFixture<BancaDoProcessoComponent>;
  let http: HttpTestingController;
  let concedidas: readonly string[];

  beforeEach(() => {
    concedidas = [PERMISSAO.selecao.bancasConsultar, PERMISSAO.selecao.bancasDesignar];
    TestBed.configureTestingModule({ providers: provedoresDaBanca(() => concedidas) });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const raiz = () => fixture.nativeElement as HTMLElement;
  const dialogo = () => raiz().querySelector('sel-registrar-substituicao-dialog') as HTMLElement;
  const regiao = () => raiz().querySelector('.integrantes__avisos') as HTMLElement;
  const avisos = () =>
    TestBed.inject(NotificationService)
      .notifications()
      .map((aviso) => aviso.title);
  const escolhas = () => Array.from(dialogo().querySelectorAll('select'), (campo) => campo.value);

  function botao(nome: string): HTMLButtonElement {
    const encontrado = Array.from(raiz().querySelectorAll('button')).find(
      (item) => item.textContent?.replace(/\s+/g, ' ').trim() === nome,
    );
    if (!encontrado) throw new Error(`Botão ausente: ${nome}`);
    return encontrado;
  }

  async function acionar(nome: string): Promise<HTMLButtonElement> {
    const alvo = botao(nome);
    alvo.focus();
    alvo.click();
    await assentar(fixture);
    return alvo;
  }

  // Os outros diálogos da banca também têm botão de cancelar.
  async function cancelar(): Promise<void> {
    Array.from(dialogo().querySelectorAll('button'))
      .find((item) => item.textContent?.trim() === 'Cancelar')
      ?.click();
    await assentar(fixture);
  }

  async function enviar(): Promise<void> {
    Array.from(dialogo().querySelectorAll('button'))
      .find((item) => /Registrar substituição|Repetir envio/.test(item.textContent ?? ''))
      ?.click();
    await assentar(fixture);
  }

  async function responderLeitura(composicaoLida: ReturnType<typeof composicao>): Promise<void> {
    http.expectOne(ROTA_DA_LEITURA).flush(composicaoLida);
    await assentar(fixture);
  }

  it('abre pela linha com a pessoa escolhida, cujo nome o leitor de tela ouve', async () => {
    fixture = await abrirBanca(http, lida());

    await acionar('Substituir Renato Teste na banca');

    expect(escolhas()).toEqual(['renato', '']);
    expect(() => botao('Substituir Isabella Teste na banca')).toThrow();
  });

  it('avisa que falta alguém no lugar do vice, na região de anúncio e com o botão fora dela', async () => {
    fixture = await abrirBanca(http, lida(DA_PRESIDENCIA));

    expect(regiao().getAttribute('role')).toBe('status');
    expect(regiao().textContent?.replace(/\s+/g, ' ')).toContain(
      `${AVISO} Diogo Teste substitui a presidência, e o lugar de vice está sem substituto de 08/02/2027 às 08:00 a 10/02/2027 às 18:00. Sem esse registro, uma pessoa a menos vota.`,
    );
    expect(regiao().querySelector('button')).toBeNull();
    expect(botao('Registrar substituto do vice')).toBeTruthy();
  });

  it('abre o segundo registro preenchido e devolve o foco ao botão ao cancelar', async () => {
    fixture = await abrirBanca(http, lida(DA_PRESIDENCIA));

    const alvo = await acionar('Registrar substituto do vice');
    expect(dialogo().contains(document.activeElement)).toBe(true);
    expect(escolhas()).toEqual(['diogo', '']);
    expect(
      Array.from(
        dialogo().querySelectorAll<HTMLInputElement>('input:not([type="checkbox"])'),
        (campo) => campo.value,
      ),
    ).toEqual(['2027-02-08T08:00', '2027-02-10T18:00']);
    expect(dialogo().querySelector('textarea')?.value).toBe('');

    await cancelar();

    expect(dialogo().querySelector('dialog')?.open).toBe(false);
    expect(document.activeElement).toBe(alvo);
  });

  it('não repete o preenchimento do aviso ao abrir pelo botão geral', async () => {
    fixture = await abrirBanca(http, lida(DA_PRESIDENCIA));
    await acionar('Registrar substituto do vice');
    await cancelar();

    await acionar('Registrar substituição');

    expect(escolhas()).toEqual(['', '']);
  });

  it('tira o aviso depois que o lugar do vice é registrado, sem refazer a região', async () => {
    fixture = await abrirBanca(http, lida(DA_PRESIDENCIA));
    const antes = regiao();
    await acionar('Registrar substituto do vice');
    await escolher(fixture, 'Quem substitui', 'isabella');
    await escrever(fixture, 'Motivo', 'Assume a presidência');

    await enviar();
    const req = http.expectOne(ROTA);
    req.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
    await responderLeitura(lida(DA_PRESIDENCIA, NO_LUGAR_DO_VICE));

    expect(req.request.body).toMatchObject({
      designacaoSubstituidaId: 'diogo',
      designacaoSubstitutaId: 'isabella',
      inicio: '2027-02-08T08:00:00-03:00',
      fim: '2027-02-10T18:00:00-03:00',
    });
    expect(regiao()).toBe(antes);
    expect(regiao().matches(':empty')).toBe(true);
    expect(textoDe(fixture)).not.toContain(AVISO);
    expect(textoDe(fixture)).not.toContain('Registrar substituto do vice');
    // O botão que abriu a janela saiu da tela: o foco volta ao título da banca, depois da releitura.
    await assentar(fixture);
    expect(document.activeElement).toBe(botao('Banca A (aberta)'));
  });

  it('mostra as substituições registradas com a função de quem é substituído', async () => {
    fixture = await abrirBanca(http, lida(substituicao('r', 'renato', 'isabella')));

    expect(textoDe(fixture)).toContain('Substituições registradas');
    expect(
      Array.from(raiz().querySelectorAll('td[data-label="Função"]')).at(-1)?.textContent?.trim(),
    ).toBe('Integrante');
  });

  it('mostra os avisos sem nenhum botão a quem não pode designar', async () => {
    concedidas = [PERMISSAO.selecao.bancasConsultar];
    fixture = await abrirBanca(http, lida(DA_PRESIDENCIA));

    expect(textoDe(fixture)).toContain(AVISO);
    expect(textoDe(fixture)).not.toContain('Registrar substitu');
    expect(textoDe(fixture)).not.toContain('Substituir');
  });

  it('informa a banca sem vice sem impedir nenhum registro', async () => {
    fixture = await abrirBanca(
      http,
      composicao(BANCA_COM_SUPLENTES.filter((item) => item.designacaoId !== 'diogo')),
    );

    expect(regiao().textContent?.replace(/\s+/g, ' ')).toContain(
      'A banca não tem vice disponível: enquanto a presidência estiver ausente, ninguém preside até a unidade trocar a designação.',
    );
    expect(botao('Registrar substituição').hasAttribute('aria-disabled')).toBe(false);
    await acionar('Substituir Marlene Teste na banca');
    expect(textoDe(fixture)).toContain('A banca não tem vice com designação confirmada.');
  });

  it('diz até quando ninguém preside enquanto o vice está substituído por um tempo', async () => {
    const doVice = substituicao('v', 'diogo', 'sofia');
    fixture = await abrirBanca(http, { ...lida(doVice), consultadaEm: '2027-02-09T12:00:00Z' });

    expect(regiao().textContent?.replace(/\s+/g, ' ')).toContain(
      'ninguém preside até 10/02/2027 às 18:00, ou até a unidade trocar a designação, o que vier primeiro.',
    );
  });

  it('repete o envio sem resposta, com a mesma chave, ao abrir pela linha de outra pessoa', async () => {
    fixture = await abrirBanca(http, lida());
    await acionar('Substituir Renato Teste na banca');
    await escolher(fixture, 'Quem substitui', 'isabella');
    await escrever(fixture, 'Início da substituição', '2027-02-08T08:00');
    await escrever(fixture, 'Fim da substituição', '2027-02-10T18:00');
    await escrever(fixture, 'Motivo', 'Férias');
    await enviar();
    const primeiro = http.expectOne(ROTA);
    recusar(primeiro, 503);
    await assentar(fixture);
    await responderLeitura(lida());
    await cancelar();
    expect(dialogo().querySelector('dialog')?.open).toBe(false);

    await acionar('Substituir Marlene Teste na banca');
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    expect(escolhas()).toEqual(['renato', 'isabella']);
    await enviar();
    const repetido = http.expectOne(ROTA);

    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
    await responderLeitura(lida());
  });

  async function pedirEncerramento(composicaoLida: ReturnType<typeof composicao>): Promise<string> {
    // Lida durante o primeiro dia do período das substituições.
    fixture = await abrirBanca(http, { ...composicaoLida, consultadaEm: '2027-02-08T12:00:00Z' });
    await clicar(fixture, 'Encerrar antes do prazo');
    return raiz().querySelector('ui-confirm-dialog p')?.textContent ?? '';
  }

  it('avisa que o vice continua substituído ao encerrar a substituição da presidência', async () => {
    const mensagem = await pedirEncerramento(lida(DA_PRESIDENCIA, NO_LUGAR_DO_VICE));

    expect(mensagem).toBe(
      'Encerrar agora a substituição de Marlene Teste por Diogo Teste? Marlene Teste volta a atuar na banca na hora. Diogo Teste continua substituído por Isabella Teste até 10/02/2027 às 18:00 e não atua. Para que volte a atuar, encerre também essa substituição.',
    );
  });

  it('cita todas as substituições que seguem no lugar do vice', async () => {
    const meio = '2027-02-09T11:00:00Z';
    const mensagem = await pedirEncerramento(
      lida(
        DA_PRESIDENCIA,
        substituicao('vice', 'diogo', 'isabella', { encerradaEm: meio }),
        substituicao('vice-2', 'diogo', 'sofia', { iniciadaEm: meio }),
      ),
    );

    expect(mensagem).toContain('por Isabella Teste até 09/02/2027 às 08:00');
    expect(mensagem).toContain(
      'A substituição de Diogo Teste por Sofia Teste, até 10/02/2027 às 18:00, continua registrada.',
    );
    expect(mensagem).toContain('encerre também essas substituições.');
  });

  it.each([
    [
      'da presidência sem registro no lugar do vice',
      DA_PRESIDENCIA,
      'Marlene Teste',
      'Diogo Teste',
    ],
    ['de um integrante', substituicao('r', 'renato', 'isabella'), 'Renato Teste', 'Isabella Teste'],
  ])(
    'diz só quem volta ao encerrar a substituição %s',
    async (_, alvo, substituida, substituta) => {
      const mensagem = await pedirEncerramento(lida(alvo));

      expect(mensagem).toBe(
        `Encerrar agora a substituição de ${substituida} por ${substituta}? ${substituida} volta a atuar na banca na hora.`,
      );
    },
  );

  it('não diz que alguém volta ao cancelar a substituição que ainda não começou', async () => {
    const depois = { iniciadaEm: '2028-03-01T11:00:00Z', encerradaEm: '2028-03-03T21:00:00Z' };
    const mensagem = await pedirEncerramento(
      lida(
        substituicao('pres', 'marlene', 'diogo', depois),
        substituicao('vice', 'diogo', 'isabella', depois),
      ),
    );

    expect(mensagem).toBe(
      'Encerrar agora a substituição de Marlene Teste por Diogo Teste? Ela ainda não começou e deixa de valer. A substituição de Diogo Teste por Isabella Teste, até 03/03/2028 às 18:00, continua registrada. Para que não seja substituído, encerre também essa substituição.',
    );
  });

  it('não diz que o vice já está afastado quando o suplente só assume o lugar dele depois', async () => {
    const amanha = substituicao('vice', 'diogo', 'isabella', {
      iniciadaEm: '2027-02-09T11:00:00Z',
    });
    const mensagem = await pedirEncerramento(lida(DA_PRESIDENCIA, amanha));

    expect(mensagem).toContain(
      'A substituição de Diogo Teste por Isabella Teste, até 10/02/2027 às 18:00, continua registrada. Para que não seja substituído, encerre também essa substituição.',
    );
    expect(mensagem).not.toContain('não atua');
  });

  it('não envia o encerramento se a pessoa cancelar', async () => {
    await pedirEncerramento(lida(DA_PRESIDENCIA));

    raiz().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-cancel"]')?.click();
    await assentar(fixture);

    http.expectNone(ROTA_DO_FIM);
    expect(fixture.componentInstance['encerrando']()).toBeNull();
  });

  it('encerra a substituição sem corpo e com chave, avisa e lê a composição de novo', async () => {
    await pedirEncerramento(lida(DA_PRESIDENCIA));

    await clicar(fixture, 'Encerrar substituição');
    const req = http.expectOne(ROTA_DO_FIM);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    await responderLeitura(lida());

    expect(req.request.body).toBeNull();
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(avisos()).toContain('Substituição encerrada antes do prazo');
  });

  it('explica a recusa ao encerrar a substituição', async () => {
    await pedirEncerramento(lida(DA_PRESIDENCIA));

    await clicar(fixture, 'Encerrar substituição');
    recusar(http.expectOne(ROTA_DO_FIM), 409, ['uniplus.selecao.banca.substituicao_sem_efeito']);
    await assentar(fixture);
    await responderLeitura(lida());

    expect(avisos()).toContain('Não foi possível encerrar a substituição');
  });

  it.each([
    ['já terminou', { iniciadaEm: '2027-02-01T11:00:00Z', encerradaEm: '2027-02-02T11:00:00Z' }],
    ['foi cancelada antes de começar', { encerradaEm: '2027-02-08T11:00:00Z' }],
  ])('não oferece encerrar a substituição que %s', async (_, periodo) => {
    fixture = await abrirBanca(http, lida(substituicao('r', 'renato', 'isabella', periodo)));

    expect(textoDe(fixture)).not.toContain('Encerrar antes do prazo');
  });

  it('não tem violação de acessibilidade com o aviso e a janela abertos', async () => {
    fixture = await abrirBanca(http, lida(DA_PRESIDENCIA));
    expect(await violacoesDeAcessibilidade(fixture)).toEqual([]);

    await acionar('Registrar substituto do vice');

    expect(await violacoesDeAcessibilidade(fixture)).toEqual([]);
  });
});
