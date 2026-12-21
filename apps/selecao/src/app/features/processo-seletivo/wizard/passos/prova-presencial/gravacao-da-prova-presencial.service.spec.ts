import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  apiFailure,
  apiOk,
  ProblemI18nService,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import {
  recusaComReferencia,
  REFERENCIA_DA_RECUSA_DE_TESTE,
} from '../../shared/gravacao/recusa-do-servidor.testing';
import { dtoComCronograma } from '../../shared/hidratacao.testing';
import { NumeracaoDasRespostasRecusadas } from '../../shared/recusas/numeracao-das-respostas-recusadas';
import type { DeclaracaoDaProvaPresencial } from './declaracao-da-prova-presencial';
import { GravacaoDaProvaPresencialService } from './gravacao-da-prova-presencial.service';

const municipio = { codigoIbge: '1504208', uf: 'PA', nome: null };
const declaracao: DeclaracaoDaProvaPresencial = {
  temProvaPresencial: true,
  municipios: [municipio],
};
const headers = new HttpHeaders();
const problema = (status: number, errors: ProblemDetails['errors'] = []): ProblemDetails => ({
  type: 'https://exemplo.org/erros/recusa',
  title: 'Recusa',
  status,
  code: 'recusa',
  traceId: 'teste',
  errors,
});

const cadastro = { definirProvaPresencial: vi.fn(), obterDetalhe: vi.fn() };

const ERRO_ESCOLHA = {
  field: '/provaPresencial',
  code: 'ProvaPresencial.PorDeclarar',
  message: 'Declare.',
};
const ERRO_LISTA = {
  field: '/provaPresencial/municipios',
  code: 'ProvaPresencial.SemMunicipio',
  message: 'Informe.',
};
const ERRO_DO_MUNICIPIO = {
  field: '/provaPresencial/municipios/0/codigoIbge',
  code: 'ProvaPresencial.MunicipioNaoConferidoNoGeo',
  message: 'Confira.',
};

const ERRO_DE_OUTRO_PASSO = {
  field: '/periodoDeInscricao',
  code: 'Cronograma.PeriodoInvalido',
  message: 'Corrija o período de inscrição.',
};

const detalheComMunicipioNomeado = () =>
  apiOk(
    dtoComCronograma({
      provaPresencial: {
        temProvaPresencial: true,
        municipios: [{ ...municipio, nome: 'Marabá' }],
      },
    }),
    200,
    headers,
  );
type DetalheLido = ReturnType<typeof detalheComMunicipioNomeado>;

function recusaDeCampos(errors: ProblemDetails['errors']) {
  return { ok: false, problem: problema(422, errors) };
}

function recusarComErros(errors: ProblemDetails['errors']): void {
  cadastro.definirProvaPresencial.mockResolvedValue(recusaDeCampos(errors));
}

function adiarRelitura(): (detalhe: DetalheLido) => void {
  let concluir: (detalhe: DetalheLido) => void = () => undefined;
  cadastro.obterDetalhe.mockReturnValue(
    new Promise<DetalheLido>((resolve) => {
      concluir = resolve;
    }),
  );
  return concluir;
}

describe('GravacaoDaProvaPresencialService', () => {
  let servico: GravacaoDaProvaPresencialService;
  let store: ProcessoSeletivoStore;

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        GravacaoDaProvaPresencialService,
        NumeracaoDasRespostasRecusadas,
        ProblemI18nService,
        { provide: CadastroInicial, useValue: cadastro },
      ],
    });
    servico = TestBed.inject(GravacaoDaProvaPresencialService);
    store = TestBed.inject(ProcessoSeletivoStore);
    store.processoSeletivoId.set('processo');
    cadastro.definirProvaPresencial.mockResolvedValue({ ok: true });
    cadastro.obterDetalhe.mockResolvedValue(detalheComMunicipioNomeado());
  });

  it('exige a declaração antes de enviar', async () => {
    expect(await servico.gravar('processo', { ...declaracao, temProvaPresencial: null })).toEqual({
      valid: false,
      messages: ['Escolha se o processo tem prova presencial.'],
    });
    expect(cadastro.definirProvaPresencial).not.toHaveBeenCalled();
  });

  it('envia a ausência de prova sem municípios', async () => {
    await servico.gravar('processo', { ...declaracao, temProvaPresencial: false });
    expect(cadastro.definirProvaPresencial).toHaveBeenCalledWith('processo', {
      temProvaPresencial: false,
      municipios: [],
    });
  });

  it('envia os municípios quando há prova', async () => {
    await servico.gravar('processo', declaracao);
    expect(cadastro.definirProvaPresencial).toHaveBeenCalledWith('processo', {
      temProvaPresencial: true,
      municipios: [{ codigoIbge: municipio.codigoIbge, uf: municipio.uf }],
    });
  });

  it('reparte as recusas 422 por campo e preserva a página', async () => {
    recusarComErros([ERRO_ESCOLHA, ERRO_LISTA]);
    await servico.gravar('processo', declaracao);
    expect(servico.recusasDaGravacao().escolha[0]).toMatchObject({
      codigo: 'ProvaPresencial.PorDeclarar',
      pagina: 'https://exemplo.org/erros/ProvaPresencial.PorDeclarar',
    });
    expect(servico.recusasDaGravacao().lista[0].codigo).toBe('ProvaPresencial.SemMunicipio');
  });

  it('leva ao resumo a causa de outro passo, sem repetir a causa da lista nem dar o título', async () => {
    recusarComErros([ERRO_LISTA, ERRO_DE_OUTRO_PASSO, { ...ERRO_LISTA }]);
    const resultado = await servico.gravar('processo', declaracao);
    expect(resultado.messages).toEqual([
      'Municípios de prova: Informe. (código ProvaPresencial.SemMunicipio; entenda a recusa em https://exemplo.org/erros/ProvaPresencial.SemMunicipio)',
      'Corrija o período de inscrição. (código Cronograma.PeriodoInvalido; entenda a recusa em https://exemplo.org/erros/Cronograma.PeriodoInvalido)',
    ]);
    expect(servico.recusasDaGravacao().lista.map((recusa) => recusa.mensagem)).toEqual([
      'Informe.',
    ]);
  });

  it('leva ao resumo a causa sem campo e a de campo que o passo não mostra', async () => {
    const semCampo = { code: 'ProvaPresencial.PorDeclarar', message: 'Declare a prova.' };
    const desconhecido = { ...ERRO_LISTA, field: '/provaPresencial/outro', message: 'Outro.' };
    recusarComErros([semCampo, desconhecido]);
    const resultado = await servico.gravar('processo', declaracao);
    expect(resultado.messages).toEqual([
      'Declare a prova. (código ProvaPresencial.PorDeclarar; entenda a recusa em https://exemplo.org/erros/ProvaPresencial.PorDeclarar)',
      'Outro. (código ProvaPresencial.SemMunicipio; entenda a recusa em https://exemplo.org/erros/ProvaPresencial.SemMunicipio)',
    ]);
    expect(servico.recusasDaGravacao().escolha).toEqual([]);
    expect(servico.recusasDaGravacao().lista).toEqual([]);
  });

  it('no conflito 409 com causas, leva ao campo a causa do campo que o passo mostra', async () => {
    cadastro.definirProvaPresencial.mockResolvedValue({
      ok: false,
      problem: problema(409, [ERRO_ESCOLHA]),
    });
    const resultado = await servico.gravar('processo', declaracao);
    expect(servico.recusasDaGravacao().escolha.map((recusa) => recusa.mensagem)).toEqual([
      'Declare.',
    ]);
    expect(resultado.messages).toEqual([
      'O processo tem prova presencial?: Declare. (código ProvaPresencial.PorDeclarar; entenda a recusa em https://exemplo.org/erros/ProvaPresencial.PorDeclarar)',
    ]);
  });

  it('no 503 com causas, ignora as causas e mostra o texto de localidades', async () => {
    cadastro.definirProvaPresencial.mockResolvedValue({
      ok: false,
      problem: problema(503, [ERRO_ESCOLHA, { code: 'Geo.Indisponivel', message: 'Fora do ar.' }]),
    });
    expect((await servico.gravar('processo', declaracao)).messages).toEqual([
      'O serviço de localidades não respondeu. Nada foi alterado; tente salvar de novo mais tarde.',
    ]);
    expect(servico.recusasDaGravacao().escolha).toEqual([]);
  });

  it.each([[[]], [[ERRO_ESCOLHA, ERRO_DO_MUNICIPIO]]])(
    'no 500, com ou sem causas (%j), mostra só o título e não marca campo',
    async (errors) => {
      cadastro.definirProvaPresencial.mockResolvedValue({
        ok: false,
        problem: problema(500, errors),
      });
      expect((await servico.gravar('processo', declaracao)).messages).toEqual(['Recusa']);
      expect(servico.recusasDaGravacao().escolha).toEqual([]);
      expect(servico.recusasDaGravacao().porMunicipio.size).toBe(0);
    },
  );

  it('com toda causa nos campos, o resumo mostra o motivo', async () => {
    recusarComErros([ERRO_ESCOLHA]);
    expect((await servico.gravar('processo', declaracao)).messages).toEqual([
      'O processo tem prova presencial?: Declare. (código ProvaPresencial.PorDeclarar; entenda a recusa em https://exemplo.org/erros/ProvaPresencial.PorDeclarar)',
    ]);
  });

  it('dá o título só à recusa 422 sem causa nenhuma', async () => {
    recusarComErros([]);
    expect((await servico.gravar('processo', declaracao)).messages).toEqual(['Recusa']);
  });

  it('mostra os municípios e a UF na ordem recebida', async () => {
    const declaracaoNomeada = { ...declaracao, municipios: [{ ...municipio, nome: 'Marabá' }] };
    recusarComErros([
      { ...ERRO_DO_MUNICIPIO, field: '/provaPresencial/municipios/0/uf' },
      ERRO_DO_MUNICIPIO,
      ERRO_ESCOLHA,
    ]);
    expect((await servico.gravar('processo', declaracaoNomeada)).messages).toEqual([
      'UF de Marabá: Confira. (código ProvaPresencial.MunicipioNaoConferidoNoGeo; entenda a recusa em https://exemplo.org/erros/ProvaPresencial.MunicipioNaoConferidoNoGeo)',
      'Marabá: Confira. (código ProvaPresencial.MunicipioNaoConferidoNoGeo; entenda a recusa em https://exemplo.org/erros/ProvaPresencial.MunicipioNaoConferidoNoGeo)',
      'O processo tem prova presencial?: Declare. (código ProvaPresencial.PorDeclarar; entenda a recusa em https://exemplo.org/erros/ProvaPresencial.PorDeclarar)',
    ]);
  });

  it('sem causas, mostra o detalhe da recusa em vez do título', async () => {
    cadastro.definirProvaPresencial.mockResolvedValue({
      ok: false,
      problem: { ...problema(422), detail: 'Confira a declaração.' },
    });
    expect((await servico.gravar('processo', declaracao)).messages).toEqual([
      'Confira a declaração.',
    ]);
  });

  it('ao escolher sem prova, tira as recusas da escolha e dos municípios', async () => {
    store.projetarSecao('provaPresencial', declaracao);
    TestBed.tick();
    recusarComErros([ERRO_ESCOLHA, ERRO_DO_MUNICIPIO]);
    await servico.gravar('processo', declaracao);
    store.patchObjectSection('provaPresencial', { ...declaracao, temProvaPresencial: false });
    TestBed.tick();
    expect(servico.recusasDaGravacao().escolha).toEqual([]);
    expect(servico.recusasDaGravacao().porMunicipio.size).toBe(0);
  });

  it('tira as recusas anteriores ao reenviar', async () => {
    recusarComErros([ERRO_ESCOLHA]);
    await servico.gravar('processo', declaracao);
    cadastro.definirProvaPresencial.mockReturnValue(new Promise(() => undefined));
    void servico.gravar('processo', declaracao);
    expect(servico.recusasDaGravacao().escolha).toEqual([]);
  });

  it('associa a recusa ao município pela posição enviada', async () => {
    recusarComErros([ERRO_DO_MUNICIPIO]);
    await servico.gravar('processo', declaracao);
    expect(servico.recusasDaGravacao().porMunicipio.get(municipio.codigoIbge)?.[0].mensagem).toBe(
      'Confira.',
    );
  });

  it('informa a falha de localidades sem registrar recusa por campo', async () => {
    cadastro.definirProvaPresencial.mockResolvedValue({ ok: false, problem: problema(503) });
    expect(await servico.gravar('processo', declaracao)).toEqual({
      valid: false,
      messages: [
        'O serviço de localidades não respondeu. Nada foi alterado; tente salvar de novo mais tarde.',
      ],
    });
    expect(servico.recusasDaGravacao().lista).toEqual([]);
    expect(servico.recusasDaGravacao().porMunicipio.size).toBe(0);
  });

  it('leva ao suporte a referência da recusa do servidor, e não a da validação local', async () => {
    const recusa = recusaComReferencia(422, 'Recusa').corpo;
    cadastro.definirProvaPresencial.mockResolvedValue({ ok: false, problem: recusa });
    const doServidor = await servico.gravar('processo', declaracao);
    const local = await servico.gravar('processo', { temProvaPresencial: null, municipios: [] });

    expect(doServidor).toMatchObject({ referenciaAoSuporte: REFERENCIA_DA_RECUSA_DE_TESTE });
    expect(local).toEqual({
      valid: false,
      messages: ['Escolha se o processo tem prova presencial.'],
    });
  });

  it('relê a seção e limpa recusas depois do sucesso', async () => {
    cadastro.definirProvaPresencial.mockResolvedValueOnce(recusaDeCampos([ERRO_ESCOLHA]));
    await servico.gravar('processo', declaracao);
    expect(servico.recusasDaGravacao().escolha).toHaveLength(1);
    expect(await servico.gravar('processo', declaracao)).toEqual({ valid: true });
    expect(servico.recusasDaGravacao().escolha).toEqual([]);
    expect(store.draft().provaPresencial.municipios[0].nome).toBe('Marabá');
    expect(servico.gravadaNoServidor()?.declaracao.municipios[0].nome).toBe('Marabá');
  });

  it('mantém o rascunho e avisa quando a releitura falha', async () => {
    const anterior = store.draft().provaPresencial;
    cadastro.obterDetalhe.mockResolvedValue(apiFailure(problema(503), 503, headers));
    expect(
      await servico.gravar('processo', {
        ...declaracao,
        municipios: [{ ...municipio, nome: 'Marabá' }],
      }),
    ).toEqual({ valid: true });
    expect(store.draft().provaPresencial).toEqual(anterior);
    expect(servico.gravadaNoServidor()).toEqual({ processoId: 'processo', declaracao });
    expect(servico.aviso()).toBe(
      'Declaração salva. Recusa Recarregue a página para ver os nomes dos municípios.',
    );
  });

  it('no conflito 409, avisa, relê o servidor e mantém o que a pessoa preencheu', async () => {
    store.projetarSecao('provaPresencial', declaracao);
    const rascunho = store.draft().provaPresencial;
    cadastro.definirProvaPresencial.mockResolvedValue({ ok: false, problem: problema(409) });
    expect(await servico.gravar('processo', declaracao)).toEqual({
      valid: false,
      messages: ['Recusa'],
    });
    expect(cadastro.obterDetalhe).toHaveBeenCalledWith('processo');
    expect(servico.aviso()).toContain('alterado por outra pessoa');
    expect(servico.gravadaNoServidor()?.declaracao.municipios[0].nome).toBe('Marabá');
    expect(store.draft().provaPresencial).toEqual(rascunho);
  });

  it('no conflito 409 sem conseguir reler, avisa e manda recarregar antes de salvar', async () => {
    cadastro.definirProvaPresencial.mockResolvedValue({ ok: false, problem: problema(409) });
    cadastro.obterDetalhe.mockRejectedValue(new Error('sem rede'));

    await servico.gravar('processo', declaracao);

    expect(servico.aviso()).toContain('recarregue a página antes de salvar de novo');
  });

  it('descarta a releitura se o processo mudar durante a espera', async () => {
    const concluirRelitura = adiarRelitura();
    const gravacao = servico.gravar('processo', declaracao);
    await vi.waitFor(() => expect(cadastro.obterDetalhe).toHaveBeenCalled());
    store.processoSeletivoId.set('outro');
    concluirRelitura(detalheComMunicipioNomeado());
    expect((await gravacao).valid).toBe(false);
    expect(store.draft().provaPresencial.municipios).toEqual([]);
  });

  it('esquece a declaração salva e o aviso ao trocar de processo', async () => {
    cadastro.obterDetalhe.mockRejectedValue(new Error('sem rede'));
    await servico.gravar('processo', declaracao);
    expect(servico.gravadaNoServidor()).not.toBeNull();
    expect(servico.aviso()).not.toBeNull();

    store.processoSeletivoId.set('outro');
    TestBed.tick();

    expect(servico.gravadaNoServidor()).toBeNull();
    expect(servico.aviso()).toBeNull();
  });

  it('esquece as recusas da gravação ao trocar de processo', async () => {
    recusarComErros([ERRO_ESCOLHA]);
    await servico.gravar('processo', declaracao);
    expect(servico.recusasDaGravacao().escolha.length).toBeGreaterThan(0);

    store.processoSeletivoId.set('outro');
    TestBed.tick();

    expect(servico.recusasDaGravacao().escolha).toEqual([]);
  });
});
