import { PapelDaPublicacaoPrevistaCodigo } from './schema';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor, isApiOk } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import {
  CaraterEtapaCodigo,
  EfeitoSuspensivoCodigo,
  OperadorCodigo,
  QuemPodeRecorrerCodigo,
  UnidadePrazoCodigo,
} from './index';
import { EtapaProcessoInput, FaseCronogramaInput } from './processos-seletivos.contrato';
import { SELECAO_BASE_PATH } from './tokens';
import { CronogramaDoProcessoApi } from './cronograma-do-processo.api';

const BASE = 'http://localhost:5000';
const ID = '01960000-0000-7000-0000-000000000515';

/** Duas fases com período em instante de Belém; a segunda com banca, publicação e recurso. */
const FASES_COM_PERIODO: readonly FaseCronogramaInput[] = [
  {
    ordem: 1,
    noMesmoMomentoDaAnterior: false,
    tipoFaseId: '01960000-0000-7000-0000-0000000006a1',
    inicio: '2026-03-01T08:00:00-03:00',
    fim: '2026-03-20T23:59:59-03:00',
    produtos: [],
    bancasRequeridas: [],
    regraRecurso: null,
  },
  {
    ordem: 2,
    noMesmoMomentoDaAnterior: false,
    tipoFaseId: '01960000-0000-7000-0000-0000000006a2',
    inicio: '2026-03-25T08:00:00-03:00',
    fim: '2026-03-25T23:59:59-03:00',
    produtos: [
      { atoCodigo: 'RESULTADO_HOMOLOGACAO', papel: PapelDaPublicacaoPrevistaCodigo.PRELIMINAR },
    ],
    bancasRequeridas: [
      {
        tipoBancaId: '01960000-0000-7000-0000-0000000006b1',
        categoriasDocumentoIds: ['01960000-0000-7000-0000-0000000006c1'],
        modalidadesDaConvocacao: ['AC'],
      },
    ],
    regraRecurso: {
      regraCodigo: 'RECURSO_PRAZO_CONTADO_DA_PUBLICACAO_DO_ATO',
      regraVersao: 'v1',
      prazoValor: 2,
      prazoUnidade: UnidadePrazoCodigo.DIAS_UTEIS,
      atoAncoraCodigo: 'RESULTADO_HOMOLOGACAO',
      admiteInstanciaSuperior: true,
      prazoSegundaInstanciaValor: 3,
      prazoSegundaInstanciaUnidade: UnidadePrazoCodigo.DIAS_UTEIS,
      efeitoSuspensivo: EfeitoSuspensivoCodigo.SEM_EFEITO_SUSPENSIVO,
      quemPodeRecorrer: QuemPodeRecorrerCodigo.CADA_UM_CONTRA_O_PROPRIO_RESULTADO,
      guardaDaVaga: null,
    },
  },
];

/** Uma fase de data delegada, sem período e sem recurso. */
const FASES_SEM_PERIODO: readonly FaseCronogramaInput[] = [
  {
    ordem: 1,
    noMesmoMomentoDaAnterior: false,
    tipoFaseId: '01960000-0000-7000-0000-0000000006a3',
    inicio: null,
    fim: null,
    produtos: [],
    bancasRequeridas: [],
    regraRecurso: null,
  },
];

describe('CronogramaDoProcessoApi', () => {
  let api: CronogramaDoProcessoApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(CronogramaDoProcessoApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  /** Pede a gravação das fases e devolve a resposta esperada e o pedido que saiu. */
  function definirFases(fases: readonly FaseCronogramaInput[], chave: string) {
    const resposta = firstValueFrom(
      api.definirCronogramaFases(ID, fases, withIdempotencyKey(chave)),
    );
    const requisicao = controller.expectOne(
      `${BASE}/api/selecao/processos-seletivos/${ID}/cronograma-fases`,
    );
    return { resposta, requisicao };
  }
  /**
   * A coleção é substituída por inteiro, e o `id` de cada item é o que critério
   * de desempate e regra de eliminação referenciam. Omiti-lo faria o servidor
   * criar outra etapa, deixando essas referências apontando para uma que deixou
   * de existir — daí o teste afirmar o corpo item a item, e não só a rota.
   */
  it('definirEtapas() envia a coleção inteira preservando o id das existentes', async () => {
    const etapas: readonly EtapaProcessoInput[] = [
      {
        id: '01960000-0000-7000-0000-0000000005e1',
        nome: 'Prova Objetiva',
        condicaoDoPublico: [
          [{ dado: 'MODALIDADE_CONVOCACAO', operador: OperadorCodigo.ALGUM_DE, valor: ['AC'] }],
        ],
        carater: CaraterEtapaCodigo.CLASSIFICATORIA,
        tipoEtapaOrigemId: '01960000-0000-7000-0000-0000000005f1',
        peso: 2,
        notaMinima: null,
        ordem: 1,
        produtos: [],
        bancas: [],
        recursos: [],
      },
      {
        nome: 'Redação',
        condicaoDoPublico: [
          [{ dado: 'MODALIDADE_CONVOCACAO', operador: OperadorCodigo.ALGUM_DE, valor: ['AC'] }],
        ],
        carater: CaraterEtapaCodigo.AMBAS,
        tipoEtapaOrigemId: '01960000-0000-7000-0000-0000000005f2',
        peso: 1,
        notaMinima: 5,
        ordem: 2,
        produtos: [],
        bancas: [],
        recursos: [],
      },
    ];

    const promise = firstValueFrom(
      api.definirEtapas(ID, etapas, withIdempotencyKey('chave-etapas')),
    );
    const req = controller.expectOne(`${BASE}/api/selecao/processos-seletivos/${ID}/etapas`);

    expect(req.request.method).toBe('PUT');
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave-etapas');
    expect(req.request.body).toEqual(etapas);
    expect(req.request.body[0].id).toBe('01960000-0000-7000-0000-0000000005e1');
    expect(req.request.body[1].id).toBeUndefined();
    req.flush(null, { status: 204, statusText: 'No Content' });

    const result = await promise;
    expect(isApiOk(result)).toBe(true);
  });
  /**
   * Processo cuja classificação é importada não tem etapa pontuada, e a coleção
   * vazia é como isso se declara. O cliente não pode transformá-la em ausência
   * de requisição nem inventar um item.
   */
  it('definirEtapas() envia a coleção vazia como corpo válido', async () => {
    const promise = firstValueFrom(api.definirEtapas(ID, [], withIdempotencyKey('chave-vazia')));
    const req = controller.expectOne(`${BASE}/api/selecao/processos-seletivos/${ID}/etapas`);

    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual([]);
    req.flush(null, { status: 204, statusText: 'No Content' });

    const result = await promise;
    expect(isApiOk(result)).toBe(true);
  });
  it('definirEtapas() propaga a recusa do domínio sem lançar', async () => {
    const promise = firstValueFrom(api.definirEtapas(ID, [], withIdempotencyKey('chave-recusa')));
    const req = controller.expectOne(`${BASE}/api/selecao/processos-seletivos/${ID}/etapas`);

    req.flush(
      {
        type: 'https://unifesspa-edu-br.github.io/uniplus-developers/erros/uniplus.selecao.processo_seletivo.nenhuma_etapa_compoe_nota',
        title: 'Ao menos uma etapa deve compor a nota final',
        status: 422,
        code: 'uniplus.selecao.processo_seletivo.nenhuma_etapa_compoe_nota',
        traceId: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );

    const result = await promise;
    expect(isApiOk(result)).toBe(false);
    if (!result.ok) expect(result.problem.status).toBe(422);
  });
  /**
   * O período é instante, não data — o contrato declara `date-time`, e o servidor
   * normaliza para UTC preservando o momento. O teste envia deslocamento de
   * Belém de propósito: um cliente que truncasse para data perderia a hora que
   * separa o fim do dia do começo dele.
   */
  it('definirCronogramaFases() envia a coleção com o período em instante', async () => {
    const { resposta, requisicao } = definirFases(FASES_COM_PERIODO, 'chave-cronograma');

    expect(requisicao.request.method).toBe('PUT');
    expect(requisicao.request.headers.get('Idempotency-Key')).toBe('chave-cronograma');
    expect(requisicao.request.body).toEqual(FASES_COM_PERIODO);
    requisicao.flush(null, { status: 204, statusText: 'No Content' });

    expect(isApiOk(await resposta)).toBe(true);
  });
  /**
   * Fase de data delegada grava sem período, e a ausência de recurso é `null`
   * explícito — não campo omitido, que o servidor leria de outro modo.
   */
  it('definirCronogramaFases() preserva período e recurso ausentes como nulos', async () => {
    const { resposta, requisicao } = definirFases(FASES_SEM_PERIODO, 'chave-sem-periodo');

    expect(requisicao.request.body).toEqual(FASES_SEM_PERIODO);
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    expect(isApiOk(await resposta)).toBe(true);
  });
  it('definirAlgoritmoContagemPrazo() envia código e versão da regra', async () => {
    const promise = firstValueFrom(
      api.definirAlgoritmoContagemPrazo(
        ID,
        { codigo: 'CONTAGEM-PRAZO-EXCLUI-DIA-INICIAL', versao: 'v1' },
        withIdempotencyKey('chave-algoritmo'),
      ),
    );
    const req = controller.expectOne(
      `${BASE}/api/selecao/processos-seletivos/${ID}/algoritmo-contagem-prazo`,
    );

    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      codigo: 'CONTAGEM-PRAZO-EXCLUI-DIA-INICIAL',
      versao: 'v1',
    });
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(isApiOk(await promise)).toBe(true);
  });
  it('definirCronogramaFases() propaga a recusa do domínio sem lançar', async () => {
    const promise = firstValueFrom(
      api.definirCronogramaFases(ID, [], withIdempotencyKey('chave-vazio')),
    );
    const req = controller.expectOne(
      `${BASE}/api/selecao/processos-seletivos/${ID}/cronograma-fases`,
    );

    req.flush(
      {
        type: 'https://unifesspa-edu-br.github.io/uniplus-developers/erros/uniplus.selecao.processo_seletivo.cronograma_fases_vazio',
        title: 'O processo deve ter ao menos uma fase no cronograma',
        status: 422,
        code: 'uniplus.selecao.processo_seletivo.cronograma_fases_vazio',
        traceId: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );

    const result = await promise;
    expect(isApiOk(result)).toBe(false);
    if (!result.ok) expect(result.problem.status).toBe(422);
  });
});
