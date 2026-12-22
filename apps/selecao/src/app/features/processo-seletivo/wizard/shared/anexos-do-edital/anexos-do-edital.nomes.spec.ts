import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { DocumentosEAtosDoProcessoApi } from '@uniplus/shared-data/selecao';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { describe, expect, it } from 'vitest';
import { StatusArquivoEnviadoCodigo, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';
import { pedidoDaListaDeAnexos, reconciliarAnexos } from './reconciliar-anexos';

function recebido(id: string, codigo: AnexoDoEditalDto['situacao']['codigo']): AnexoDoEditalDto {
  return {
    documentoId: id,
    nome: ` ${id} `,
    ordem: 1,
    nomeArquivo: `${id}.pdf`,
    formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
    situacao: { codigo, rotulo: codigo },
  };
}

describe('nomes guardados dos anexos', () => {
  it('monta o PUT com todos os itens guardados, incluindo pendentes, em ordem', () => {
    const itens = reconciliarAnexos(
      [
        recebido('b', StatusArquivoEnviadoCodigo.PENDENTE),
        recebido('a', StatusArquivoEnviadoCodigo.CONFIRMADO),
      ],
      [],
      [],
    );
    expect(pedidoDaListaDeAnexos(itens)).toEqual({
      anexos: [
        { documentoId: 'b', nome: 'b' },
        { documentoId: 'a', nome: 'a' },
      ],
    });
  });
});

const gravados = [
  recebido('a', StatusArquivoEnviadoCodigo.CONFIRMADO),
  recebido('b', StatusArquivoEnviadoCodigo.PENDENTE),
];
const api = {
  listarAnexosDoEdital: vi.fn(),
  listarDocumentosAPublicar: vi.fn(),
  definirAnexosDoEdital: vi.fn(),
  removerDocumentoAPublicar: vi.fn(),
};
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function montar() {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.passoAtual.set(store.totalDePassos - 1);
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
  return { store, fixture, host: fixture.nativeElement as HTMLElement };
}

function mudarNome(host: HTMLElement, id: string, valor: string): void {
  const campo = host.querySelector<HTMLInputElement>(`#anexo-nome-${id}`);
  if (!campo) throw new Error('Campo de nome ausente');
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
  campo.dispatchEvent(new Event('change'));
}

function problema(status: number, fields: string[] = []) {
  return {
    ok: false as const,
    status,
    problem: {
      status,
      title: `Falha ${status}`,
      code: 'falha',
      type: '',
      traceId: '',
      errors: fields.map((field) => ({ field, code: field, message: `Recusa ${field}` })),
    },
  };
}

function nomeRepetido() {
  const resposta = problema(422, ['anexos[1].nome']);
  resposta.problem.errors[0].code = 'uniplus.selecao.ato_do_processo.anexo_nome_repetido';
  return resposta;
}

describe('gravação de nomes na tela', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: gravados }));
    api.listarDocumentosAPublicar.mockReturnValue(of({ ok: true, data: [] }));
    TestBed.configureTestingModule({
      imports: [AnexosDoEditalComponent],
      providers: [
        LeituraDoAtoPublicado,
        { provide: BASE_DA_LEITURA, useValue: 'http://localhost:5000' },
        ProcessoSeletivoStore,
        ListaDeAnexosDoRascunho,
        AlteracoesDaListaDeAnexos,
        TrocaDeOrdemDosAnexos,
        NumeracaoDasRespostasRecusadas,
        provideHttpClient(),
        { provide: DocumentosEAtosDoProcessoApi, useValue: api },
        { provide: PermissoesService, useValue: { tem: () => true } },
      ],
    });
  });

  it('envia o change com todos os anexos e espera a resposta', async () => {
    const resposta = new Subject<{ ok: true; data: AnexoDoEditalDto[] }>();
    api.definirAnexosDoEdital.mockReturnValue(resposta);
    const c = await montar();
    mudarNome(c.host, 'a', 'Novo');
    await tick();
    expect(api.definirAnexosDoEdital).toHaveBeenCalledWith('processo', {
      anexos: [
        { documentoId: 'a', nome: 'Novo' },
        { documentoId: 'b', nome: 'b' },
      ],
    });
    expect(TestBed.inject(ListaDeAnexosDoRascunho).impedimentos()).toContain(
      'Aguarde a conclusão das alterações nos anexos do edital.',
    );
    resposta.next({ ok: true, data: [{ ...gravados[0], nome: 'Novo' }, gravados[1]] });
    await tick();
  });

  it('apresenta as recusas de duas posições e da lista sem perder o nome', async () => {
    api.definirAnexosDoEdital.mockReturnValue(
      of(problema(422, ['anexos[0].nome', 'anexos[1].documentoId', 'anexos'])),
    );
    const c = await montar();
    mudarNome(c.host, 'a', 'Novo');
    await tick();
    c.fixture.detectChanges();
    expect(c.host.querySelector('#anexo-nome-recusa-a')?.textContent).toContain(
      'Recusa anexos[0].nome',
    );
    expect(c.host.querySelector('#anexo-nome-recusa-b')?.textContent).toContain(
      'Recusa anexos[1].documentoId',
    );
    expect(c.host.textContent).toContain('Recusa anexos');
    expect(c.host.textContent).toContain('Nome ainda não guardado.');
    expect((c.host.querySelector('#anexo-nome-a') as HTMLInputElement).value).toBe('Novo');
  });

  it('remove o alerta e a recusa ao voltar ao nome gravado sem novo envio', async () => {
    api.definirAnexosDoEdital.mockReturnValue(of(nomeRepetido()));
    const c = await montar();
    mudarNome(c.host, 'b', 'a');
    await tick();
    c.fixture.detectChanges();
    expect(c.host.querySelector('ui-alert')?.textContent).toContain('Falha 422');
    expect(c.host.querySelector('#anexo-nome-recusa-b')?.textContent).toContain('Recusa');
    mudarNome(c.host, 'b', gravados[1].nome);
    await tick();
    c.fixture.detectChanges();
    expect(c.host.querySelector('ui-alert')).toBeNull();
    expect(c.host.querySelector('#anexo-nome-recusa-b')).toBeNull();
    expect(api.definirAnexosDoEdital).toHaveBeenCalledOnce();
  });

  it('remove o alerta e a recusa quando a volta ao nome gravado precede a resposta', async () => {
    const resposta = new Subject<ReturnType<typeof problema>>();
    api.definirAnexosDoEdital.mockReturnValue(resposta);
    const c = await montar();
    mudarNome(c.host, 'b', 'a');
    await tick();
    mudarNome(c.host, 'b', gravados[1].nome);
    resposta.next(nomeRepetido());
    await tick();
    c.fixture.detectChanges();
    expect(c.host.querySelector('ui-alert')).toBeNull();
    expect(c.host.querySelector('#anexo-nome-recusa-b')).toBeNull();
    expect(api.definirAnexosDoEdital).toHaveBeenCalledOnce();
  });

  it('relê uma só vez após falha ao guardar', async () => {
    api.definirAnexosDoEdital.mockReturnValue(of(problema(503)));
    const c = await montar();
    expect(api.listarAnexosDoEdital).toHaveBeenCalledTimes(1);
    mudarNome(c.host, 'a', 'Novo');
    await tick();
    expect(api.listarAnexosDoEdital).toHaveBeenCalledTimes(2);
  });

  it('ao reverter, usa o nome relido quando o pedido pode ter sido guardado', async () => {
    api.definirAnexosDoEdital.mockReturnValue(of(problema(503)));
    const c = await montar();
    mudarNome(c.host, 'a', 'Novo');
    await tick();
    api.listarAnexosDoEdital.mockReturnValue(
      of({ ok: true, data: [{ ...gravados[0], nome: 'Novo' }, gravados[1]] }),
    );
    mudarNome(c.host, 'a', gravados[0].nome);
    await tick();
    expect(c.store.draft().publicacao.anexos[0].nome).toBe('Novo');
    expect(TestBed.inject(AlteracoesDaListaDeAnexos).impedimentos()).toEqual([]);
    expect(api.listarAnexosDoEdital).toHaveBeenCalledTimes(3);
    expect(api.definirAnexosDoEdital).toHaveBeenCalledOnce();
  });

  it('devolve o foco ao título quando guardar de novo conclui', async () => {
    api.definirAnexosDoEdital.mockReturnValueOnce(of(problema(503)));
    const c = await montar();
    mudarNome(c.host, 'a', 'Novo');
    await tick();
    c.fixture.detectChanges();
    const botao = c.host.querySelector<HTMLButtonElement>('#guardar-nomes-anexos');
    expect(botao).not.toBeNull();
    botao?.focus();
    api.definirAnexosDoEdital.mockReturnValue(
      of({ ok: true, data: [{ ...gravados[0], nome: 'Novo' }, gravados[1]] }),
    );
    api.listarAnexosDoEdital.mockReturnValue(
      of({ ok: true, data: [{ ...gravados[0], nome: 'Novo' }, gravados[1]] }),
    );
    botao?.click();
    await tick();
    c.fixture.detectChanges();
    await tick();
    c.fixture.detectChanges();
    expect(c.host.querySelector('#guardar-nomes-anexos')).toBeNull();
    expect(document.activeElement?.id).toBe('anexos-edital-titulo');
  });

  it.each(['503', 'rede'])('mantém o nome e oferece nova tentativa em falha %s', async (falha) => {
    api.definirAnexosDoEdital.mockReturnValue(
      falha === 'rede' ? throwError(() => new Error('rede')) : of(problema(503)),
    );
    const c = await montar();
    mudarNome(c.host, 'a', 'Novo');
    await tick();
    c.fixture.detectChanges();
    expect(c.host.textContent).toContain('Nome ainda não guardado.');
    expect(c.host.querySelector('#guardar-nomes-anexos')).not.toBeNull();
    expect((c.host.querySelector('#anexo-nome-a') as HTMLInputElement).value).toBe('Novo');
  });
});
