import { signal } from '@angular/core';
import { type ComponentFixture } from '@angular/core/testing';

import {
  arquivoVerificado,
  bloco,
  configurarOBloco,
  documento,
  entradasDoBloco,
  montarOBloco,
  naTela,
  nestaFase,
} from './documentos-da-inscricao.testing';
import type { DocumentoAvaliado } from './documentos-avaliados';
import type { AlteracoesDosArquivos, EnvioDeDocumentos } from './envio-de-documentos';
import type { FormularioDoCandidatoComponent } from './formulario-do-candidato';

const AVISO_DO_REENVIO = 'O arquivo só vale depois que você enviar a inscrição de novo.';
const ARQUIVO_NOVO = 'Novo: só vale depois que você enviar a inscrição de novo.';
const ENVIO: EnvioDeDocumentos = {
  arquivos: signal([]),
  nomesEscolhidos: signal<ReadonlyMap<string, string>>(new Map()),
  alteracoes: signal<AlteracoesDosArquivos>(new Map()),
  mudancas: signal(0),
  ocupado: signal(false),
  oQueSeEnvia: 'a inscrição' as const,
  enviar: vi.fn(),
  remover: vi.fn(),
  baixar: vi.fn(),
};

describe('Bloco de documentos da inscrição — arquivo depois do envio', () => {
  let fixture: ComponentFixture<FormularioDoCandidatoComponent>;

  beforeEach(configurarOBloco);

  const montar = (documentos: DocumentoAvaliado[], gravadas: ReadonlySet<string>): HTMLElement => {
    const avaliacao = naTela(nestaFase(...documentos));
    fixture = montarOBloco(entradasDoBloco(avaliacao, ENVIO, gravadas));
    fixture.componentRef.setInput('formularioJaEnviado', true);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  const laudo = (outros: Parameters<typeof documento>[1] = {}) =>
    documento('Laudo médico', { ocorrenciaId: 'o1', ...outros });

  const camposDeArquivo = (tela: HTMLElement) => [
    ...bloco(tela).querySelectorAll<HTMLInputElement>('input[type="file"]'),
  ];

  const idsDaDescricao = (campo: HTMLInputElement): string[] =>
    campo.getAttribute('aria-describedby')?.split(' ') ?? [];

  /** O texto de cada elemento que descreve o campo; `undefined` acusa um id que não existe. */
  const descricao = (tela: HTMLElement, campo: HTMLInputElement) =>
    idsDaDescricao(campo).map((id) => tela.querySelector(`#${id}`)?.textContent?.trim());

  /** O parágrafo do aviso do campo; fora da vista quando leva `sr-only`. */
  const aviso = (tela: HTMLElement) =>
    [...bloco(tela).querySelectorAll('p')].find((p) => p.textContent?.trim() === AVISO_DO_REENVIO);

  const arquivoNovo = (arquivoId: string) => ({
    ...arquivoVerificado(arquivoId),
    daCorrecaoPendente: true,
  });

  it('a ocorrência nova recebe o arquivo, com o aviso no nome lido do campo', () => {
    const tela = montar([laudo()], new Set());
    const [campo] = camposDeArquivo(tela);

    expect(bloco(tela).textContent).not.toContain('Salve o rascunho');
    expect(campo.disabled).toBe(false);
    expect(descricao(tela, campo)).toContain(AVISO_DO_REENVIO);
    expect(aviso(tela)?.classList).not.toContain('sr-only');
  });

  it.each([[['a1']], [['a1', 'a2']]])(
    'com arquivo novo verificado (%j), o aviso sai da vista e continua a descrever o campo',
    (ids) => {
      const tela = montar([laudo({ arquivos: ids.map(arquivoNovo) })], new Set());
      const [campo] = camposDeArquivo(tela);

      const linhasNovas = [...bloco(tela).querySelectorAll('.uni-uploader__item')].filter((linha) =>
        linha.textContent?.includes(ARQUIVO_NOVO),
      );

      expect(linhasNovas).toHaveLength(ids.length);
      expect(aviso(tela)?.classList).toContain('sr-only');
      expect(descricao(tela, campo)).toContain(AVISO_DO_REENVIO);
      expect(descricao(tela, campo)).not.toContain(undefined);
    },
  );

  it('com o arquivo ainda em verificação, o aviso continua à vista', () => {
    const emVerificacao = { ...arquivoNovo('a1'), situacao: 'EM_VERIFICACAO' as const };
    const tela = montar([laudo({ arquivos: [emVerificacao] })], new Set());

    expect(descricao(tela, camposDeArquivo(tela)[0])).toContain(AVISO_DO_REENVIO);
    expect(aviso(tela)?.classList).not.toContain('sr-only');
  });

  it('duas ocorrências novas têm cada uma o seu aviso, com ids distintos', () => {
    const tela = montar([laudo(), documento('Atestado', { ocorrenciaId: 'o2' })], new Set());
    const campos = camposDeArquivo(tela);

    expect(campos.map((campo) => descricao(tela, campo))).toEqual([
      expect.arrayContaining([AVISO_DO_REENVIO]),
      expect.arrayContaining([AVISO_DO_REENVIO]),
    ]);
    const ids = campos.flatMap(idsDaDescricao);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('a ocorrência já gravada não recebe o aviso', () => {
    const tela = montar([laudo()], new Set(['o1']));

    expect(camposDeArquivo(tela)).toHaveLength(1);
    expect(bloco(tela).textContent).not.toContain(AVISO_DO_REENVIO);
  });

  it('sem autorização da API o campo fica desabilitado, sem pedir rascunho', () => {
    const tela = montar([laudo({ acoes: { podeEnviarArquivo: false } })], new Set());

    expect(camposDeArquivo(tela)[0].disabled).toBe(true);
    expect(bloco(tela).textContent).not.toContain('Salve o rascunho');
  });
});
