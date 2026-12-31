import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  type CertamePublicoResponse,
  type EventoDaLinhaDoTempoResponse,
  PapelDoDocumento,
  PORTAL_BASE_PATH,
  SituacaoDaInscricao,
} from '@uniplus/shared-data/portal';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  type CertameParaPublicacoes,
  PublicacoesRepository,
  type PublicacoesPorCertame,
} from './publicacoes.repository';

const BASE = 'http://localhost:5000';
const ACERVO = 'http://localhost:9000/uniplus-acervo-publico/editais';

const medicina: CertameParaPublicacoes = {
  processoSeletivoId: '01960000-0000-7000-0000-0000000000a1',
  identificadorLegivel: 'psr-medicina-2027',
};

const campo: CertameParaPublicacoes = {
  processoSeletivoId: '01960000-0000-7000-0000-0000000000a2',
  identificadorLegivel: 'pse-campo-2027',
};

function pagina(certame: CertameParaPublicacoes): CertamePublicoResponse {
  return {
    identificador: certame.identificadorLegivel,
    nome: 'Processo Seletivo',
    numeroEdital: 'XX/2026',
    situacao: SituacaoDaInscricao.inscricoesAbertas,
    documentoEditalUrl: `${ACERVO}/${certame.identificadorLegivel}/retificacao.pdf`,
    dataDoAto: '2026-10-20',
    aviso: null,
    linhaDoTempo: [
      {
        id: '01960000-0000-7000-0000-0000000000b2',
        data: '2026-10-20',
        titulo: 'Retificação nº YY/2026',
        numero: 'YY/2026',
        ano: 2026,
        tipo: { codigo: 'EDITAL_RETIFICACAO', nome: 'Retificação' },
        descricao: 'Corrige o cronograma.',
        documentoUrl: `${ACERVO}/${certame.identificadorLegivel}/retificacao.pdf`,
        papel: null,
        documentos: [
          {
            papel: PapelDoDocumento.anexo,
            nome: 'cronograma.docx',
            tipoDeMidia: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            tamanhoBytes: 86016,
            url: `${ACERVO}/${certame.identificadorLegivel}/cronograma.docx`,
          },
          {
            papel: PapelDoDocumento.principal,
            nome: 'retificacao.pdf',
            tipoDeMidia: 'application/pdf',
            tamanhoBytes: 1258291,
            url: `${ACERVO}/${certame.identificadorLegivel}/retificacao.pdf`,
          },
        ],
      },
      {
        id: '01960000-0000-7000-0000-0000000000b1',
        data: '2026-10-11',
        titulo: 'Edital de abertura nº XX/2026',
        numero: 'XX/2026',
        ano: 2026,
        tipo: { codigo: 'EDITAL_ABERTURA', nome: 'Edital de abertura' },
        descricao: null,
        documentoUrl: null,
        papel: null,
        documentos: [],
      },
    ],
  };
}

describe('PublicacoesRepository', () => {
  let repositorio: PublicacoesRepository;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: PORTAL_BASE_PATH, useValue: BASE },
      ],
    });
    repositorio = TestBed.inject(PublicacoesRepository);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  function url(certame: CertameParaPublicacoes): string {
    return `${BASE}/api/portal/certames/${certame.identificadorLegivel}`;
  }

  async function buscar(
    certames: readonly CertameParaPublicacoes[],
    responder: () => void,
  ): Promise<PublicacoesPorCertame> {
    const promessa = firstValueFrom(repositorio.buscarPorCertames(certames));
    responder();
    return promessa;
  }

  it('lê a página pública de cada certame pelo identificador legível, com o vendor MIME do contrato', async () => {
    const porCertame = await buscar([medicina], () => {
      const req = controller.expectOne(url(medicina));
      expect(req.request.headers.get('Accept')).toBe(
        'application/vnd.uniplus.certame-publico.v1+json',
      );
      req.flush(pagina(medicina));
    });

    expect(porCertame.get(medicina.processoSeletivoId)?.documentoEditalUrl).toBe(
      `${ACERVO}/psr-medicina-2027/retificacao.pdf`,
    );
  });

  it('mantém a ordem do contrato, do mais recente ao mais antigo, com o motivo apenas de quem o tem', async () => {
    const porCertame = await buscar([medicina], () =>
      controller.expectOne(url(medicina)).flush(pagina(medicina)),
    );

    const publicacoes = porCertame.get(medicina.processoSeletivoId)?.publicacoes ?? [];
    expect(publicacoes.map((p) => [p.titulo, p.tipo, p.descricao])).toEqual([
      ['Retificação nº YY/2026', 'Retificação', 'Corrige o cronograma.'],
      ['Edital de abertura nº XX/2026', 'Edital de abertura', undefined],
    ]);
  });

  it('usa o papel da API para resultados com títulos iguais e correção', async () => {
    const base = pagina(medicina);
    const original = base.linhaDoTempo[0];
    const eventos: EventoDaLinhaDoTempoResponse[] = [
      { ...original, titulo: 'Resultado', papel: { codigo: 'DEFINITIVO', rotulo: 'Definitivo' } },
      { ...original, titulo: 'Resultado', papel: { codigo: 'PRELIMINAR', rotulo: 'Preliminar' } },
      { ...original, titulo: 'Retificação', papel: { codigo: 'PRELIMINAR', rotulo: 'Preliminar' } },
      { ...original, titulo: 'Convocação', papel: null },
    ];
    const resultado = await buscar([medicina], () =>
      controller.expectOne(url(medicina)).flush({ ...base, linhaDoTempo: eventos }),
    );
    expect(resultado.get(medicina.processoSeletivoId)?.publicacoes.map((p) => p.titulo)).toEqual([
      'Resultado — Definitivo',
      'Resultado — Preliminar',
      'Retificação — Preliminar',
      'Convocação',
    ]);
  });

  it('separa o principal dos anexos, qualquer que seja a ordem da lista, com formato e tamanho legíveis', async () => {
    const porCertame = await buscar([medicina], () =>
      controller.expectOne(url(medicina)).flush(pagina(medicina)),
    );

    const [retificacao, abertura] = porCertame.get(medicina.processoSeletivoId)?.publicacoes ?? [];
    expect(retificacao.documentos.principal).toEqual({
      nome: 'retificacao.pdf',
      formato: 'PDF',
      tamanho: '1,2 MB',
      url: `${ACERVO}/psr-medicina-2027/retificacao.pdf`,
    });
    expect(retificacao.documentos.anexos).toEqual([
      {
        nome: 'cronograma.docx',
        formato: 'DOCX',
        tamanho: '84 KB',
        url: `${ACERVO}/psr-medicina-2027/cronograma.docx`,
      },
    ]);
    expect(abertura.documentos).toEqual({ anexos: [] });
  });

  it('mapeia retificação com URL e errata sem URL', async () => {
    const dados = pagina(medicina);
    const natureza = (valor: 'retificacao' | 'errata') =>
      valor as NonNullable<EventoDaLinhaDoTempoResponse['corrigidaPor']>['natureza'];
    const eventos = dados.linhaDoTempo.map((evento, indice) => ({
      ...evento,
      corrigidaPor:
        indice === 0
          ? {
              atoId: 'ato-3',
              titulo: 'Retificação fictícia',
              natureza: natureza('retificacao'),
              documentoUrl: `${ACERVO}/correcao.pdf`,
            }
          : {
              atoId: 'ato-4',
              titulo: 'Errata fictícia',
              natureza: natureza('errata'),
              documentoUrl: null,
            },
    }));
    const resultado = await buscar([medicina], () =>
      controller.expectOne(url(medicina)).flush({ ...dados, linhaDoTempo: eventos }),
    );
    const publicacoes = resultado.get(medicina.processoSeletivoId)?.publicacoes ?? [];
    expect(publicacoes[0].correcao).toEqual({
      natureza: 'retificacao',
      titulo: 'Retificação fictícia',
      documentoUrl: `${ACERVO}/correcao.pdf`,
    });
    expect(publicacoes[1].correcao).toEqual({ natureza: 'errata', titulo: 'Errata fictícia' });
  });

  it('mapeia substituição com URL e omite os campos ausentes', async () => {
    const dados = pagina(medicina);
    const eventos = dados.linhaDoTempo.map((evento, indice) =>
      indice === 0
        ? {
            ...evento,
            substituidaPor: {
              atoId: 'ato-3',
              titulo: 'Edital substituto',
              data: '2026-10-21',
              documentoUrl: `${ACERVO}/novo.pdf`,
            },
          }
        : { ...evento, corrigidaPor: null, substituidaPor: null },
    );
    const resultado = await buscar([medicina], () =>
      controller.expectOne(url(medicina)).flush({ ...dados, linhaDoTempo: eventos }),
    );
    const publicacoes = resultado.get(medicina.processoSeletivoId)?.publicacoes ?? [];
    expect(publicacoes[0].substituicao).toEqual({
      data: '2026-10-21',
      documentoUrl: `${ACERVO}/novo.pdf`,
    });
    expect(publicacoes[1]).not.toHaveProperty('correcao');
    expect(publicacoes[1]).not.toHaveProperty('substituicao');
  });

  it('o aviso da linha do tempo incompleta acompanha a lista', async () => {
    const porCertame = await buscar([medicina], () =>
      controller
        .expectOne(url(medicina))
        .flush({ ...pagina(medicina), aviso: 'Pode estar incompleta.' }),
    );

    expect(porCertame.get(medicina.processoSeletivoId)?.aviso).toBe('Pode estar incompleta.');
    expect(porCertame.get(medicina.processoSeletivoId)?.publicacoes).toHaveLength(2);
  });

  it('o certame cuja consulta falha fica marcado como falha, sem afetar os demais', async () => {
    const porCertame = await buscar([medicina, campo], () => {
      controller
        .expectOne(url(medicina))
        .flush({ title: 'Falha' }, { status: 503, statusText: 'Erro' });
      controller.expectOne(url(campo)).flush(pagina(campo));
    });

    expect(porCertame.get(medicina.processoSeletivoId)).toBeNull();
    expect(porCertame.get(campo.processoSeletivoId)?.publicacoes).toHaveLength(2);
  });

  it('página sem certames não consulta nada', async () => {
    const porCertame = await buscar([], () => undefined);

    expect(porCertame.size).toBe(0);
  });
});
