import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CPF_FICTICIO,
  CPF_FICTICIO_COM_MASCARA,
  assentar,
  clicar,
  escrever,
  recusar,
  textoDe,
} from '../dialogos.testing';
import { IncluirPessoaDialogComponent } from './incluir-pessoa-dialog.component';
import {
  ENVIO_DO_TERMO,
  LOCAL_DA_PORTARIA,
  ROTA_DAS_PESSOAS,
  ROTA_DA_CONTA,
  ROTA_DO_TERMO,
  armazenado,
  armazenamentoSimulado,
  contaParaPortaria,
  pdf,
  provedoresDaInclusao,
} from './portaria.testing';

const PREFIXO = 'uniplus.selecao.portaria.';
/** Outro CPF fictício válido; nenhuma pessoa real. */
const OUTRO_CPF = '11144477735';
const TEXTO_SEM_RESPOSTA =
  'Não recebemos a resposta do servidor ao registrar o arquivo do termo. O arquivo continua escolhido. Tente de novo: ele não é registrado duas vezes.';

describe('IncluirPessoaDialogComponent', () => {
  let fixture: ComponentFixture<IncluirPessoaDialogComponent>;
  let http: HttpTestingController;
  let armazenamento: ReturnType<typeof armazenamentoSimulado>;
  let atualizar: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    armazenamento = armazenamentoSimulado();
    TestBed.configureTestingModule({ providers: provedoresDaInclusao(armazenamento) });
    http = TestBed.inject(HttpTestingController);
    atualizar = vi.fn<() => void>();
    fixture = TestBed.createComponent(IncluirPessoaDialogComponent);
    fixture.componentRef.setInput('portaria', LOCAL_DA_PORTARIA);
    fixture.componentRef.setInput('numeroDaPortaria', '12/2027');
    fixture.componentInstance.atualizar.subscribe(atualizar);
    await abrir();
  });

  afterEach(() => http.verify());

  async function abrir(): Promise<void> {
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
  }

  const elemento = <T extends HTMLElement>(seletor: string): T | null =>
    fixture.nativeElement.querySelector(seletor);

  async function consultar(extra = {}, cpf = CPF_FICTICIO_COM_MASCARA): Promise<void> {
    await escrever(fixture, 'CPF da pessoa', cpf);
    await clicar(fixture, 'Consultar conta');
    http.expectOne(ROTA_DA_CONTA).flush(contaParaPortaria(extra));
    await assentar(fixture);
  }

  async function anexar(): Promise<void> {
    fixture.debugElement
      .query(By.directive(FileUploadComponent))
      .triggerEventHandler('selectedFileChange', pdf());
    await assentar(fixture);
  }

  async function preencher(): Promise<void> {
    await escrever(fixture, 'Telefone com DDD', '(94) 99999-0000');
    await escrever(fixture, 'E-mail de contato', 'fernanda@exemplo.test');
    await anexar();
    elemento<HTMLInputElement>('input[type="checkbox"]')?.click();
    await assentar(fixture);
  }

  async function darEndereco(): Promise<void> {
    http.expectOne(ROTA_DO_TERMO).flush(ENVIO_DO_TERMO);
    await assentar(fixture);
  }

  async function incluirComTermo(): Promise<TestRequest> {
    await clicar(fixture, 'Incluir');
    await darEndereco();
    return http.expectOne(ROTA_DAS_PESSOAS);
  }

  async function prontaParaIncluir(): Promise<void> {
    await consultar();
    await preencher();
  }

  it('envia o PDF e depois inclui a pessoa, pronta para a próxima', async () => {
    await prontaParaIncluir();
    const pedido = await incluirComTermo();

    expect(armazenamento.enviar).toHaveBeenCalledOnce();
    expect(pedido.request.body).toEqual({
      cpf: CPF_FICTICIO,
      telefone: '94999990000',
      email: 'fernanda@exemplo.test',
      termo: { id: ENVIO_DO_TERMO.termoId, eTag: '"abc"' },
    });
    pedido.flush({ id: 'pessoa-1', nome: 'Fernanda Teste' });
    await assentar(fixture);

    expect(elemento<HTMLInputElement>('input')?.value).toBe('');
    expect(textoDe(fixture)).not.toContain('Fernanda Teste');
    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('devolve o foco ao CPF quando os campos já estão habilitados', async () => {
    await prontaParaIncluir();
    const pedido = await incluirComTermo();
    const cpf = elemento<HTMLInputElement>('input[id$="-cpf"]');
    const grupo = cpf?.closest('fieldset');
    const estadosAoFocar: boolean[] = [];
    cpf?.addEventListener('focus', () => estadosAoFocar.push(grupo?.disabled ?? true));
    expect(grupo?.disabled).toBe(true);

    pedido.flush({ id: 'pessoa-1', nome: 'Fernanda Teste' });
    await assentar(fixture);

    expect(estadosAoFocar).toEqual([false]);
    expect(document.activeElement).toBe(cpf);
  });

  it('pede a releitura da portaria quando ela muda durante a inclusão', async () => {
    await prontaParaIncluir();
    const pedido = await incluirComTermo();

    recusar(pedido, 409, ['uniplus.concorrencia.conflito']);
    await assentar(fixture);

    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('com o termo aproveitado, inclui sem arquivo nem conferência', async () => {
    await consultar({ termoAproveitado: true });
    await escrever(fixture, 'Telefone com DDD', '(94) 99999-0000');
    await escrever(fixture, 'E-mail de contato', 'fernanda@exemplo.test');

    expect(elemento('input[type="file"]')).toBeNull();
    expect(elemento('input[type="checkbox"]')).toBeNull();
    await clicar(fixture, 'Incluir');

    const pedido = http.expectOne(ROTA_DAS_PESSOAS);
    expect(pedido.request.body).toHaveProperty('termo', null);
    expect(armazenamento.enviar).not.toHaveBeenCalled();
    pedido.flush({ id: 'pessoa-1', nome: 'Fernanda Teste' });
    await assentar(fixture);
  });

  it('não envia nada com campo por preencher', async () => {
    await consultar();
    await clicar(fixture, 'Incluir');

    expect(textoDe(fixture)).toContain('Informe o telefone com DDD.');
    expect(textoDe(fixture)).toContain('Escolha o PDF do termo assinado.');
    expect(textoDe(fixture)).toContain('Confira a assinatura no PDF');
    expect(armazenamento.enviar).not.toHaveBeenCalled();
  });

  it('depois de recusa do contato, repete sem enviar o PDF de novo', async () => {
    await prontaParaIncluir();
    recusar(await incluirComTermo(), 422, [
      `${PREFIXO}telefone_invalido`,
      `${PREFIXO}email_de_contato_invalido`,
    ]);
    await assentar(fixture);

    const invalidos = fixture.nativeElement.querySelectorAll('input[aria-invalid="true"]');
    expect(invalidos).toHaveLength(2);
    await clicar(fixture, 'Incluir');

    const repetido = http.expectOne(ROTA_DAS_PESSOAS);
    expect(repetido.request.body.termo.id).toBe(ENVIO_DO_TERMO.termoId);
    expect(armazenamento.enviar).toHaveBeenCalledOnce();
    repetido.flush({ id: 'pessoa-1', nome: 'Fernanda Teste' });
    await assentar(fixture);
  });

  it('no limite de consultas, diz quanto esperar e deixa tentar de novo', async () => {
    await prontaParaIncluir();
    const inclusao = await incluirComTermo();
    inclusao.flush(
      { code: 'uniplus.selecao.banca.limite_de_consultas_excedido', status: 429, title: 'Limite' },
      {
        status: 429,
        statusText: 'Too Many Requests',
        headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '600' },
      },
    );
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('que também vale para a inclusão');
    expect(textoDe(fixture)).toContain('Tente de novo em cerca de 10 minutos.');
    expect(textoDe(fixture)).not.toContain('Repetir envio');

    await clicar(fixture, 'Incluir');
    http.expectOne(ROTA_DAS_PESSOAS).flush({ id: 'pessoa-1' }, { status: 201, statusText: 'Ok' });
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('cerca de 10 minutos');
  });

  it('com o termo recusado, envia o mesmo arquivo de novo', async () => {
    await prontaParaIncluir();
    recusar(await incluirComTermo(), 422, [`${PREFIXO}termo_invalido`]);
    await assentar(fixture);

    (await incluirComTermo()).flush({ id: 'pessoa-1', nome: 'Fernanda Teste' });
    await assentar(fixture);
    expect(armazenamento.enviar).toHaveBeenCalledTimes(2);
  });

  it('trocar o CPF não leva o contato, o arquivo nem o termo da outra pessoa', async () => {
    await prontaParaIncluir();
    recusar(await incluirComTermo(), 422, [`${PREFIXO}telefone_invalido`]);
    await assentar(fixture);

    await consultar({ cpf: OUTRO_CPF }, OUTRO_CPF);
    await clicar(fixture, 'Incluir');

    expect(textoDe(fixture)).toContain('Informe o telefone com DDD.');
    expect(textoDe(fixture)).toContain('Escolha o PDF do termo assinado.');
    expect(elemento<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(false);
  });

  it('sem resposta, fechar e reabrir repete o mesmo envio, com a mesma chave', async () => {
    await prontaParaIncluir();
    const primeiro = await incluirComTermo();
    recusar(primeiro, 503);
    await assentar(fixture);

    await clicar(fixture, 'Fechar');
    await abrir();
    await clicar(fixture, 'Repetir envio');

    const segundo = http.expectOne(ROTA_DAS_PESSOAS);
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(armazenamento.enviar).toHaveBeenCalledOnce();
    segundo.flush({ id: 'pessoa-1', nome: 'Fernanda Teste' });
    await assentar(fixture);
  });

  it('recusa da inclusão, outro PDF e registro sem resposta: mostra a falta de resposta do arquivo', async () => {
    await prontaParaIncluir();
    recusar(await incluirComTermo(), 422, [
      { codigo: `${PREFIXO}termo_invalido`, mensagem: 'A API recusou o termo.' },
    ]);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('A API recusou o termo.');

    await anexar();
    elemento<HTMLInputElement>('input[type="checkbox"]')?.click();
    await assentar(fixture);
    await clicar(fixture, 'Incluir');
    recusar(http.expectOne(ROTA_DO_TERMO), 503);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain(TEXTO_SEM_RESPOSTA);
    expect(textoDe(fixture)).not.toContain('A API recusou o termo.');
  });

  it('registro sem resposta, nova consulta com termo aproveitado e inclusão sem resposta: mostra o texto da inclusão', async () => {
    await prontaParaIncluir();
    await clicar(fixture, 'Incluir');
    recusar(http.expectOne(ROTA_DO_TERMO), 503);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain(TEXTO_SEM_RESPOSTA);

    await clicar(fixture, 'Consultar conta');
    http.expectOne(ROTA_DA_CONTA).flush(contaParaPortaria({ termoAproveitado: true }));
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain(TEXTO_SEM_RESPOSTA);

    await clicar(fixture, 'Incluir');
    recusar(http.expectOne(ROTA_DAS_PESSOAS), 503);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain(
      'Não recebemos a resposta do servidor e não sabemos se a operação foi feita.',
    );
    expect(textoDe(fixture)).not.toContain(TEXTO_SEM_RESPOSTA);
  });

  it('sem resposta ao registrar o termo avisa, mantém arquivo e conferência e repete com a mesma chave', async () => {
    await prontaParaIncluir();
    await clicar(fixture, 'Incluir');
    const primeiro = http.expectOne(ROTA_DO_TERMO);
    recusar(primeiro, 503);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain(TEXTO_SEM_RESPOSTA);
    expect(textoDe(fixture)).not.toContain('atualize a composição da banca');
    expect(elemento<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(true);
    expect(textoDe(fixture)).toContain('termo.pdf');
    expect(elemento('[role="alert"]')?.textContent).toContain(TEXTO_SEM_RESPOSTA);
    expect(document.activeElement).toBe(elemento('[data-recusa-geral]'));

    await clicar(fixture, 'Incluir');
    const segundo = http.expectOne(ROTA_DO_TERMO);
    expect(segundo.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    segundo.flush(ENVIO_DO_TERMO);
    await assentar(fixture);

    expect(armazenamento.enviar).toHaveBeenCalledOnce();
    const inclusao = http.expectOne(ROTA_DAS_PESSOAS);
    inclusao.flush({ id: 'pessoa-1', nome: 'Fernanda Teste' });
    await assentar(fixture);
    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('não inclui quando a portaria muda enquanto o PDF é enviado', async () => {
    const envio = new Subject<never>();
    armazenamento.enviar.mockReturnValueOnce(envio);
    await prontaParaIncluir();
    await clicar(fixture, 'Incluir');
    await darEndereco();

    fixture.componentRef.setInput('portaria', { ...LOCAL_DA_PORTARIA, portariaId: 'outra' });
    await assentar(fixture);
    armazenado().subscribe((resposta) => envio.next(resposta as never));
    envio.complete();
    await assentar(fixture);

    http.expectNone(ROTA_DAS_PESSOAS);
  });

  it('não repete o CPF em endereço, aviso nem anúncio', async () => {
    await prontaParaIncluir();
    const pedido = await incluirComTermo();
    expect(pedido.request.urlWithParams).not.toContain(CPF_FICTICIO);
    recusar(pedido, 503);
    await assentar(fixture);

    const anunciado = [...fixture.nativeElement.querySelectorAll('[role="alert"], [role="status"]')]
      .map((regiao) => (regiao as HTMLElement).textContent)
      .join(' ');
    expect(anunciado).not.toContain(CPF_FICTICIO);
    expect(anunciado).not.toContain(CPF_FICTICIO_COM_MASCARA);
  });
});
