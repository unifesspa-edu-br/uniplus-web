import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type InscricaoDto } from '@uniplus/shared-data/selecao';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { AvaliacaoDaInscricaoEstado } from './avaliacao-da-inscricao.estado';
import { ConferenciaDaGravacao } from './conferencia-da-gravacao';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import { EscolhaDoCurso } from './escolha-do-curso';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { okDe } from './gravacao-da-inscricao.testing';
import { RESPONDIDA, inscricao } from './inscricao-do-candidato.page.testing';
import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';
import { LeituraDaInscricao } from './leitura-da-inscricao';

const PENDENTE = { formulariosComArquivoAlterado: ['INSCRICAO'] };
const inscricaoPendente = () => inscricao({ ...RESPONDIDA, alteracaoNaoEnviada: PENDENTE });

describe('releitura depois do descarte de arquivos', () => {
  const atual = signal<InscricaoDto | null>(null);
  const envio = { esquecerOQueFoiEnviado: vi.fn(), ocupado: signal(false) };
  const servico = { obter: vi.fn() };
  const leitura = {
    processoId: signal('processo-1'),
    inscricao: atual,
    baseDaComparacao: signal(null),
    adotarRevisao: vi.fn(),
    recarregar: vi.fn(),
  };
  let gravacao: GravacaoDaInscricao;

  beforeEach(() => {
    vi.clearAllMocks();
    atual.set(inscricaoPendente());
    TestBed.configureTestingModule({
      providers: [
        GravacaoDaInscricao,
        AnuncioDaInscricao,
        { provide: InscricaoDoCandidatoService, useValue: servico },
        { provide: LeituraDaInscricao, useValue: leitura },
        { provide: EnvioDeDocumentosDaInscricao, useValue: { paraOProcesso: () => envio } },
        { provide: EscolhaDoCurso, useValue: {} },
        { provide: ConferenciaDaGravacao, useValue: {} },
        { provide: AvaliacaoDaInscricaoEstado, useValue: {} },
      ],
    });
    gravacao = TestBed.inject(GravacaoDaInscricao);
  });

  it('esquece o envio quando a correção pendente encerrou', () => {
    const relida = { ...inscricaoPendente(), alteracaoNaoEnviada: null };
    servico.obter.mockReturnValue(of(okDe(relida)));
    gravacao.relerARevisao().subscribe();
    expect(envio.esquecerOQueFoiEnviado).toHaveBeenCalledOnce();
    expect(leitura.adotarRevisao).toHaveBeenCalledWith(relida);
  });

  it('não esquece o envio quando a correção continua pendente', () => {
    servico.obter.mockReturnValue(of(okDe(inscricaoPendente())));
    gravacao.relerARevisao().subscribe();
    expect(envio.esquecerOQueFoiEnviado).not.toHaveBeenCalled();
    expect(leitura.adotarRevisao).toHaveBeenCalledOnce();
  });

  it('não esquece arquivo recém-confirmado quando a tela já não tinha correção', () => {
    atual.set({ ...inscricaoPendente(), alteracaoNaoEnviada: null });
    servico.obter.mockReturnValue(of(okDe({ ...inscricaoPendente(), alteracaoNaoEnviada: null })));
    gravacao.relerARevisao().subscribe();
    expect(envio.esquecerOQueFoiEnviado).not.toHaveBeenCalled();
    expect(leitura.adotarRevisao).toHaveBeenCalledOnce();
  });

  it('esquece o envio antes de recarregar por conflito', () => {
    const anterior = inscricaoPendente();
    const relida = {
      ...anterior,
      alteracaoNaoEnviada: null,
      formulario: { ...anterior.formulario, respostas: { OUTRA: 'alterada' } },
    };
    servico.obter.mockReturnValue(of(okDe(relida)));
    gravacao.relerARevisao().subscribe();
    expect(envio.esquecerOQueFoiEnviado).toHaveBeenCalledOnce();
    expect(leitura.recarregar).toHaveBeenCalledOnce();
    expect(envio.esquecerOQueFoiEnviado.mock.invocationCallOrder[0]).toBeLessThan(
      leitura.recarregar.mock.invocationCallOrder[0],
    );
  });
});
