import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { GEO_BASE_PATH } from '@uniplus/shared-data/geo';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { SELECAO_BASE_PATH, SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { CatalogoDeUnidadesDoCadastro } from '../cronograma/catalogos/catalogo-de-unidades-do-cadastro.service';
import { dtoComCronograma } from '../../shared/hidratacao.testing';
import { problema, tick } from './identificacao-identificador.testing';
import { IdentificacaoPassoComponent } from './identificacao.component';

const BASE = 'http://localhost:5000';
const MARABA = { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' };
const BELEM = { codigoIbge: '1501402', nome: 'Belém', uf: 'PA' };

describe('Correção do município de um processo em rascunho', () => {
  let componente: IdentificacaoPassoComponent;
  let store: ProcessoSeletivoStore;
  let http: HttpTestingController;
  let host: HTMLElement;
  let detectar: () => void;
  const dto = dtoComCronograma({
    localidade: MARABA,
    identificadorLegivel: 'medicina-2027',
    situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO, nome: 'Rascunho' },
  });
  const rota = `${BASE}/api/selecao/processos-seletivos/${dto.id}/localidade`;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IdentificacaoPassoComponent],
      providers: [
        ProcessoSeletivoStore,
        CadastroInicial,
        GravacaoDoProcesso,
        CatalogoDeUnidadesDoCadastro,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: ORGANIZACAO_BASE_PATH, useValue: BASE },
        { provide: GEO_BASE_PATH, useValue: BASE },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(IdentificacaoPassoComponent);
    componente = fixture.componentInstance;
    host = fixture.nativeElement as HTMLElement;
    detectar = () => fixture.detectChanges();
    store = TestBed.inject(ProcessoSeletivoStore);
    http = TestBed.inject(HttpTestingController);
    http.expectOne(`${BASE}/api/organizacao/unidades?limit=100`).flush([]);
    store.hidratar(dto);
    detectar();
  });

  afterEach(() => http.verify());

  function escolher(localidade: typeof BELEM): void {
    store.patchObjectSection('identificacao', { localidade });
    detectar();
  }

  it('reabre com o município gravado, editável e sem nada a gravar', () => {
    const campo = host.querySelector<HTMLInputElement>('#f-localidade');
    expect(campo?.value).toBe('Marabá — PA');
    expect(campo?.disabled).toBe(false);
    expect(componente.rotuloDeAvanco()).toBe('Próximo');
  });

  it('avisa antes e grava o município escolhido ao avançar', async () => {
    escolher(BELEM);
    expect(host.querySelector('.alert--warning')?.textContent).toContain('Marabá — PA');
    expect(componente.rotuloDeAvanco()).toBe('Gravar e avançar');

    const gravacao = componente.persistir();
    await tick();
    const pedido = http.expectOne(rota);
    expect(pedido.request.body).toEqual(BELEM);
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    pedido.flush(null, { status: 204, statusText: 'No Content' });

    expect(await gravacao).toEqual({ valid: true });
    detectar();
    expect(componente.rotuloDeAvanco()).toBe('Próximo');
    expect(host.querySelector('.alert--warning')).toBeNull();
  });

  it('mostra a recusa junto do município, mesmo a que aponta o nome da cidade', async () => {
    escolher(BELEM);
    const gravacao = componente.persistir();
    await tick();
    const recusa = problema(422, 'uniplus.teste.recusa', 'Recusado');
    const errors = [{ field: 'nome', code: 'uniplus.teste.nome', message: 'Cidade recusada.' }];
    http.expectOne(rota).flush({ ...recusa.body, errors }, recusa.opts);

    expect((await gravacao).valid).toBe(false);
    detectar();
    expect(host.querySelector('#f-localidade-erro')?.textContent).toContain('Cidade recusada.');
    const campo = host.querySelector('#f-localidade');
    expect(campo?.getAttribute('aria-describedby')).toContain('f-localidade-erro');
    expect(host.querySelector('#f-nome')?.getAttribute('aria-invalid')).toBeNull();
  });

  it('deixa a falha 503 no aviso geral e permite repetir a gravação', async () => {
    escolher(BELEM);
    const gravacao = componente.persistir();
    await tick();
    const falha = problema(503, 'uniplus.internal.unexpected', 'Serviço indisponível');
    http.expectOne(rota).flush(falha.body, falha.opts);

    const resultado = await gravacao;
    detectar();
    expect(resultado.valid).toBe(false);
    expect(resultado.messages).toContain('Serviço indisponível');
    expect(host.querySelector('#f-localidade-erro')?.textContent?.trim()).toBe('');
    expect(host.querySelector('#f-localidade')?.getAttribute('aria-invalid')).toBeNull();
    expect(store.localidadeGravada()).toBeUndefined();
    expect(componente.rotuloDeAvanco()).toBe('Gravar e avançar');
  });

  it('mantém a causa de um 503 da localidade no aviso geral', async () => {
    escolher(BELEM);
    const gravacao = componente.persistir();
    await tick();
    const falha = problema(503, 'uniplus.internal.unexpected', 'Serviço indisponível');
    const errors = [
      { field: 'localidade', code: 'uniplus.teste.localidade', message: 'Município indisponível.' },
    ];
    http.expectOne(rota).flush({ ...falha.body, errors }, falha.opts);

    const resultado = await gravacao;
    detectar();
    expect(resultado.valid).toBe(false);
    expect(resultado.messages).toContain(
      'Município que rege os prazos: Município indisponível. (código uniplus.teste.localidade)',
    );
    expect(host.querySelector('#f-localidade-erro')?.textContent?.trim()).toBe('');
    expect(host.querySelector('#f-localidade')?.getAttribute('aria-invalid')).toBeNull();
  });

  it('repete o PUT da localidade com a mesma chave após um 503', async () => {
    escolher(BELEM);
    const primeira = componente.persistir();
    await tick();
    const original = http.expectOne(rota);
    expect(original.request.method).toBe('PUT');
    expect(original.request.body).toEqual(BELEM);
    const chave = original.request.headers.get('Idempotency-Key');
    expect(chave).toBeTruthy();
    const falha = problema(503, 'uniplus.internal.unexpected', 'Serviço indisponível');
    original.flush(falha.body, falha.opts);
    expect((await primeira).valid).toBe(false);

    const repeticao = TestBed.inject(GravacaoDoProcesso).repetirGravacaoPendente();
    const pedido = http.expectOne(rota);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toEqual(BELEM);
    expect(pedido.request.headers.get('Idempotency-Key')).toBe(chave);
    pedido.flush(null, { status: 204, statusText: 'No Content' });

    expect((await repeticao)?.ok).toBe(true);
    TestBed.inject(GravacaoDoProcesso).confirmarRepeticao({
      recurso: 'localidade',
      passo: 'identificacao',
    });
    expect(store.localidadeGravada()).toEqual(BELEM);
  });

  it('mostra a causa de validação da localidade no campo', async () => {
    escolher(BELEM);
    const gravacao = componente.persistir();
    await tick();
    const recusa = problema(422, 'uniplus.teste.recusa', 'Recusado');
    const errors = [
      { field: 'localidade', code: 'uniplus.teste.localidade', message: 'Município recusado.' },
    ];
    http.expectOne(rota).flush({ ...recusa.body, errors }, recusa.opts);

    expect((await gravacao).valid).toBe(false);
    detectar();
    expect(host.querySelector('#f-localidade-erro')?.textContent).toContain('Município recusado.');
    expect(host.querySelector('#f-localidade')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('mantém causas gerais da localidade apenas no aviso geral', async () => {
    escolher(BELEM);
    const gravacao = componente.persistir();
    await tick();
    const recusa = problema(422, 'uniplus.teste.recusa', 'Recusado');
    const errors = [{ code: 'uniplus.teste.geral', message: 'Operação recusada.' }];
    http.expectOne(rota).flush({ ...recusa.body, errors }, recusa.opts);

    const resultado = await gravacao;
    detectar();
    expect(resultado.messages).toContain('Operação recusada. (código uniplus.teste.geral)');
    expect(host.querySelector('#f-localidade-erro')?.textContent?.trim()).toBe('');
    expect(host.querySelector('#f-localidade')?.getAttribute('aria-invalid')).toBeNull();
  });

  const rotaIdentificador = `${BASE}/api/selecao/processos-seletivos/${dto.id}/identificador-legivel`;

  function alterarOsDoisCampos(): void {
    store.patchObjectSection('identificacao', {
      identificadorLegivel: 'outro-2027',
      localidade: BELEM,
    });
    detectar();
  }

  function recusarIdentificador(): void {
    const recusa = problema(
      409,
      'uniplus.selecao.processo_seletivo.identificador_legivel_em_uso',
      'O identificador legível já é usado por outro processo seletivo',
    );
    http.expectOne(rotaIdentificador).flush(recusa.body, recusa.opts);
  }

  function conferirRecusaDoIdentificador(): void {
    expect(host.querySelector('#f-identificador-erro')?.textContent).toContain('já é usado');
    expect(host.querySelector('#f-identificador')?.getAttribute('aria-invalid')).toBe('true');
  }

  it('mostra as duas recusas nos respectivos campos quando ambos são recusados', async () => {
    alterarOsDoisCampos();
    const gravacao = componente.persistir();
    recusarIdentificador();
    await tick();
    const recusa = problema(422, 'uniplus.teste.recusa', 'Recusado');
    const errors = [{ field: 'nome', code: 'uniplus.teste.nome', message: 'Cidade recusada.' }];
    const pedido = http.expectOne(rota);
    expect(pedido.request.body).toEqual(BELEM);
    pedido.flush({ ...recusa.body, errors }, recusa.opts);
    expect((await gravacao).valid).toBe(false);
    detectar();
    conferirRecusaDoIdentificador();
    expect(host.querySelector('#f-localidade-erro')?.textContent).toContain('Cidade recusada.');
    expect(host.querySelector('#f-localidade')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('preserva as referências das recusas do identificador e do município', async () => {
    alterarOsDoisCampos();
    const gravacao = componente.persistir();
    const identificador = problema(409, 'uniplus.teste.identificador', 'Identificador recusado');
    const traceIdentificador = '11111111111111111111111111111111';
    http
      .expectOne(rotaIdentificador)
      .flush({ ...identificador.body, traceId: traceIdentificador }, identificador.opts);
    await tick();
    const municipio = problema(422, 'uniplus.teste.municipio', 'Município recusado');
    const traceMunicipio = '22222222222222222222222222222222';
    http.expectOne(rota).flush({ ...municipio.body, traceId: traceMunicipio }, municipio.opts);

    const resultado = await gravacao;
    expect(resultado.valid).toBe(false);
    expect(resultado.referenciaAoSuporte).toMatchObject({
      identificadorDoPedido: traceIdentificador,
    });
    expect(resultado.messages?.join(' ')).toContain(traceMunicipio);
    expect(resultado.messages?.join(' ')).toContain('uniplus.teste.municipio');
  });

  it('grava o município e mostra apenas a recusa do identificador', async () => {
    alterarOsDoisCampos();
    const gravacao = componente.persistir();
    recusarIdentificador();
    await tick();
    const pedido = http.expectOne(rota);
    expect(pedido.request.body).toEqual(BELEM);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    expect((await gravacao).valid).toBe(false);
    detectar();
    conferirRecusaDoIdentificador();
    expect(host.querySelector('#f-localidade-erro')?.textContent?.trim()).toBe('');
    const campo = host.querySelector('#f-localidade');
    expect(campo?.getAttribute('aria-invalid')).toBeNull();
    expect(campo?.getAttribute('aria-describedby')).not.toContain('f-localidade-erro');
    expect(store.localidadeGravada()).toEqual(BELEM);
  });

  it('retira a recusa do município quando uma nova gravação aceita os dois campos', async () => {
    alterarOsDoisCampos();
    const primeira = componente.persistir();
    recusarIdentificador();
    await tick();
    const recusa = problema(422, 'uniplus.teste.recusa', 'Recusado');
    const errors = [{ field: 'nome', code: 'uniplus.teste.nome', message: 'Cidade recusada.' }];
    http.expectOne(rota).flush({ ...recusa.body, errors }, recusa.opts);
    expect((await primeira).valid).toBe(false);
    detectar();
    expect(host.querySelector('#f-localidade-erro')?.textContent).toContain('Cidade recusada.');
    expect(host.querySelector('#f-localidade')?.getAttribute('aria-invalid')).toBe('true');
    expect(host.querySelector('#f-localidade')?.getAttribute('aria-describedby')).toContain(
      'f-localidade-erro',
    );

    const segunda = componente.persistir();
    http.expectOne(rotaIdentificador).flush(null, { status: 204, statusText: 'No Content' });
    await tick();
    http.expectOne(rota).flush(null, { status: 204, statusText: 'No Content' });
    expect(await segunda).toEqual({ valid: true });
    detectar();
    expect(host.querySelector('#f-localidade-erro')?.textContent?.trim()).toBe('');
    const campo = host.querySelector('#f-localidade');
    expect(campo?.getAttribute('aria-invalid')).toBeNull();
    expect(campo?.getAttribute('aria-describedby')).not.toContain('f-localidade-erro');
  });

  it('não envia o município quando o identificador fica sem resposta conclusiva', async () => {
    alterarOsDoisCampos();
    const gravacao = componente.persistir();
    const falha = problema(503, 'uniplus.internal.unexpected', 'Serviço indisponível');
    http.expectOne(rotaIdentificador).flush(falha.body, falha.opts);
    await tick();
    expect((await gravacao).valid).toBe(false);
    http.expectNone(rota);
    expect(store.localidadeGravada()).toEqual(MARABA);
  });
});
