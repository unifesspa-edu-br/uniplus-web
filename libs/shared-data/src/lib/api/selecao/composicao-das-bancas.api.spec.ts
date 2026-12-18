import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  apiResultInterceptor,
  buildVendorMimeAccept,
  comRecusaDePermissaoTratadaNaChamada,
  isApiOk,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { ComposicaoDasBancasApi } from './composicao-das-bancas.api';
import {
  FuncaoNaBancaCodigo,
  TitularidadeNaBancaCodigo,
  type LocalDaBanca,
  type PedidoDeIntegrante,
} from './composicao-das-bancas.contrato';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const PROCESSO = '01960000-0000-7000-0000-000000000001';
const FASE = '01960000-0000-7000-0000-000000000002';
const ETAPA = '01960000-0000-7000-0000-000000000003';
const BANCA = '01960000-0000-7000-0000-000000000004';
const DESIGNACAO = '01960000-0000-7000-0000-000000000005';
const SUBSTITUICAO = '01960000-0000-7000-0000-000000000006';

const DA_FASE: LocalDaBanca = {
  processoId: PROCESSO,
  faseId: FASE,
  etapaId: null,
  bancaId: BANCA,
};
const DA_ETAPA: LocalDaBanca = { ...DA_FASE, etapaId: ETAPA };

const RAIZ_DA_FASE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO}/fases/${FASE}`;
const RAIZ_DA_ETAPA = `${RAIZ_DA_FASE}/etapas/${ETAPA}`;

const CPF = '52998224725';
const CONTA = {
  contaId: '6f1c2a7e-0000-4000-8000-000000000001',
  nomeParaExibicao: 'Fernanda Teste',
  cpf: CPF,
};

const INTEGRANTE: PedidoDeIntegrante = {
  emissor: 'https://emissor.exemplo/realms/teste',
  contaId: 'conta-ficticia-0001',
  nome: 'Betina Teste',
  titularidade: TitularidadeNaBancaCodigo.TITULAR,
  funcao: FuncaoNaBancaCodigo.PRESIDENCIA,
  vigenteDe: '2027-01-10T11:00:00Z',
  vigenteAte: null,
};

describe('ComposicaoDasBancasApi', () => {
  let api: ComposicaoDasBancasApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(ComposicaoDasBancasApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('obterComposicao() lê a banca da fase pelo tipo de mídia da composição', async () => {
    const promise = firstValueFrom(api.obterComposicao(DA_FASE));
    const req = controller.expectOne(`${RAIZ_DA_FASE}/bancas/${BANCA}/composicao`);

    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('composicao-da-banca', 1));
    req.flush({ consultadaEm: '2027-01-10T12:00:00Z', designacoes: [], substituicoes: [] });

    expect(isApiOk(await promise)).toBe(true);
  });

  it('obterComposicao() mantém no contexto da chamada a marca recebida de quem a pediu', async () => {
    const promise = firstValueFrom(
      api.obterComposicao(DA_FASE, comRecusaDePermissaoTratadaNaChamada()),
    );
    const req = controller.expectOne(`${RAIZ_DA_FASE}/bancas/${BANCA}/composicao`);

    expect(req.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    req.flush({ consultadaEm: '2027-01-10T12:00:00Z', designacoes: [], substituicoes: [] });

    expect(isApiOk(await promise)).toBe(true);
  });

  it('obterComposicao() lê a banca da etapa pela rota que traz a etapa', async () => {
    const promise = firstValueFrom(api.obterComposicao(DA_ETAPA));
    const req = controller.expectOne(`${RAIZ_DA_ETAPA}/bancas/${BANCA}/composicao`);

    req.flush({ consultadaEm: '2027-01-10T12:00:00Z', designacoes: [], substituicoes: [] });

    expect(isApiOk(await promise)).toBe(true);
  });

  it('incluirIntegrante() envia a pessoa com a chave de idempotência e devolve a designação', async () => {
    const promise = firstValueFrom(
      api.incluirIntegrante(DA_FASE, INTEGRANTE, withIdempotencyKey('chave-incluir')),
    );
    const req = controller.expectOne(`${RAIZ_DA_FASE}/bancas/${BANCA}/designacoes`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(INTEGRANTE);
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave-incluir');
    req.flush(JSON.stringify(DESIGNACAO), { status: 201, statusText: 'Created' });

    expect(isApiOk(await promise)).toBe(true);
  });

  it('incluirIntegrante() na banca da etapa usa a rota da etapa', async () => {
    const promise = firstValueFrom(
      api.incluirIntegrante(DA_ETAPA, INTEGRANTE, withIdempotencyKey('chave-etapa')),
    );
    const req = controller.expectOne(`${RAIZ_DA_ETAPA}/bancas/${BANCA}/designacoes`);

    req.flush(JSON.stringify(DESIGNACAO), { status: 201, statusText: 'Created' });

    expect(isApiOk(await promise)).toBe(true);
  });

  describe('consultarContaPeloCpf()', () => {
    function consultar(local = DA_FASE) {
      const promise = firstValueFrom(
        api.consultarContaPeloCpf(local, { cpf: CPF }, comRecusaDePermissaoTratadaNaChamada()),
      );
      const req = controller.expectOne(`${RAIZ_DA_FASE}/bancas/${BANCA}/consulta-de-conta`);
      return { promise, req };
    }

    it('posta na rota da banca da fase com o CPF só no corpo', () => {
      const { req } = consultar();

      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ cpf: CPF });
      expect(req.request.url).not.toContain(CPF);
      req.flush(CONTA);
    });

    it('não leva chave de idempotência', () => {
      const { req } = consultar();

      expect(req.request.headers.has('Idempotency-Key')).toBe(false);
      req.flush(CONTA);
    });

    it('pede a mídia da conta para designação, versão 1', () => {
      const { req } = consultar();

      expect(req.request.headers.get('Accept')).toBe(
        buildVendorMimeAccept('conta-para-designacao', 1),
      );
      req.flush(CONTA);
    });

    it('mantém no contexto a marca de quem mostra a recusa de permissão na tela', () => {
      const { req } = consultar();

      expect(req.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
      req.flush(CONTA);
    });

    it('devolve a conta encontrada', async () => {
      const { promise, req } = consultar();
      req.flush(CONTA);

      const resultado = await promise;
      expect(isApiOk(resultado) && resultado.data).toEqual(CONTA);
    });
  });

  it('consultarContaPeloCpf() na banca da etapa usa a rota da etapa', async () => {
    const promise = firstValueFrom(
      api.consultarContaPeloCpf(DA_ETAPA, { cpf: CPF }, comRecusaDePermissaoTratadaNaChamada()),
    );
    const req = controller.expectOne(`${RAIZ_DA_ETAPA}/bancas/${BANCA}/consulta-de-conta`);

    req.flush(CONTA);

    expect(isApiOk(await promise)).toBe(true);
  });

  it('retirarIntegrante() apaga quem está em montagem, sem chave de idempotência', async () => {
    const promise = firstValueFrom(api.retirarIntegrante(DA_FASE, DESIGNACAO));
    const req = controller.expectOne(`${RAIZ_DA_FASE}/bancas/${BANCA}/designacoes/${DESIGNACAO}`);

    expect(req.request.method).toBe('DELETE');
    expect(req.request.headers.has('Idempotency-Key')).toBe(false);
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(isApiOk(await promise)).toBe(true);
  });

  it('retirarIntegrante() leva o contexto recebido, para a recusa de permissão ficar na tela', async () => {
    const contexto = comRecusaDePermissaoTratadaNaChamada();
    const promise = firstValueFrom(api.retirarIntegrante(DA_FASE, DESIGNACAO, contexto));
    const req = controller.expectOne(`${RAIZ_DA_FASE}/bancas/${BANCA}/designacoes/${DESIGNACAO}`);

    expect(req.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(isApiOk(await promise)).toBe(true);
  });

  it('confirmarComposicao() envia a portaria com a chave de idempotência', async () => {
    const promise = firstValueFrom(
      api.confirmarComposicao(
        DA_FASE,
        { numeroDaPortaria: 'Portaria 12/2027' },
        withIdempotencyKey('chave-confirmar'),
      ),
    );
    const req = controller.expectOne(`${RAIZ_DA_FASE}/bancas/${BANCA}/designacoes/confirmacao`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ numeroDaPortaria: 'Portaria 12/2027' });
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave-confirmar');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(isApiOk(await promise)).toBe(true);
  });

  it('revogarDesignacao() posta a revogação sem corpo e com a chave de idempotência', async () => {
    const promise = firstValueFrom(
      api.revogarDesignacao(DA_ETAPA, DESIGNACAO, withIdempotencyKey('chave-revogar')),
    );
    const req = controller.expectOne(
      `${RAIZ_DA_ETAPA}/bancas/${BANCA}/designacoes/${DESIGNACAO}/revogacao`,
    );

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave-revogar');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(isApiOk(await promise)).toBe(true);
  });

  it('registrarSubstituicao() envia o período e o motivo com a chave de idempotência', async () => {
    const pedido = {
      designacaoSubstituidaId: DESIGNACAO,
      designacaoSubstitutaId: SUBSTITUICAO,
      inicio: '2027-02-01T11:00:00Z',
      fim: '2027-02-10T11:00:00Z',
      motivo: 'Afastamento para tratamento de saúde',
    };
    const promise = firstValueFrom(
      api.registrarSubstituicao(DA_FASE, pedido, withIdempotencyKey('chave-substituir')),
    );
    const req = controller.expectOne(`${RAIZ_DA_FASE}/bancas/${BANCA}/substituicoes`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(pedido);
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave-substituir');
    req.flush(JSON.stringify(SUBSTITUICAO), { status: 201, statusText: 'Created' });

    expect(isApiOk(await promise)).toBe(true);
  });

  it('anteciparFimDaSubstituicao() posta sem corpo e com a chave de idempotência', async () => {
    const promise = firstValueFrom(
      api.anteciparFimDaSubstituicao(DA_FASE, SUBSTITUICAO, withIdempotencyKey('chave-antecipar')),
    );
    const req = controller.expectOne(
      `${RAIZ_DA_FASE}/bancas/${BANCA}/substituicoes/${SUBSTITUICAO}/antecipacao-do-fim`,
    );

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave-antecipar');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(isApiOk(await promise)).toBe(true);
  });
});
