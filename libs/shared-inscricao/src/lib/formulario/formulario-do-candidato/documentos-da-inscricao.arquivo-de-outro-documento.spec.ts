import { signal } from '@angular/core';

import { ou } from './documentos-avaliados.testing';
import type { ArquivoDoDocumento, DocumentoAvaliado } from './documentos-avaliados';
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
import type { AlteracoesDosArquivos, EnvioDeDocumentos } from './envio-de-documentos';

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

const HISTORICO = 'Histórico escolar';

/** O mesmo documento pedido para outra finalidade: usa o arquivo do que recebe o envio. */
const peloArquivoDeOutro = (ajustes: Partial<Omit<DocumentoAvaliado, 'situacao'>> = {}) =>
  documento(HISTORICO, {
    exigenciaId: 'exigencia-da-escola-publica',
    exigenciaDeEnvioId: `exigencia-${HISTORICO}`,
    acoes: { podeEnviarArquivo: false },
    ...ajustes,
  });

describe('Bloco de documentos da inscrição — documento que usa o arquivo de outro', () => {
  beforeEach(configurarOBloco);

  const montar = (
    documentos: DocumentoAvaliado[],
    envio: EnvioDeDocumentos | null = ENVIO,
    ocorrenciasGravadas: ReadonlySet<string> | null = null,
  ): HTMLElement => {
    const entradas = entradasDoBloco(naTela(nestaFase(...documentos)), envio, ocorrenciasGravadas);
    return bloco(montarOBloco(entradas).nativeElement as HTMLElement);
  };
  const cartoes = (tela: HTMLElement) => [...tela.querySelectorAll<HTMLElement>('li')];
  const atalho = (cartao: HTMLElement) =>
    cartao.querySelector<HTMLButtonElement>('.documentos-da-inscricao__de-outro button');
  const frase = (cartao: HTMLElement) =>
    cartao
      .querySelector('.documentos-da-inscricao__de-outro')
      ?.textContent?.replace(/\s+/g, ' ')
      .trim();

  it('diz de qual documento vem o arquivo, sem campo para anexar nem remover', () => {
    const [recebe, usa] = cartoes(montar([documento(HISTORICO), peloArquivoDeOutro()]));

    expect(recebe.querySelector('insc-envio-do-documento')).not.toBeNull();
    expect(frase(recebe)).toBeUndefined();
    expect(usa.querySelector('insc-envio-do-documento, input[type="file"]')).toBeNull();
    expect(frase(usa)).toBe(
      'Usa o arquivo enviado em Histórico escolar, item que recebe o arquivo.',
    );
  });

  it('o atalho leva o foco ao título do documento que recebe, mesmo sem envio liberado', () => {
    const recebe = documento(HISTORICO, { acoes: { podeEnviarArquivo: false } });
    const [doQueRecebe, doQueUsa] = cartoes(montar([recebe, peloArquivoDeOutro()]));

    atalho(doQueUsa)?.click();

    expect(document.activeElement).toBe(doQueRecebe.querySelector('h4'));
  });

  it('acha o documento que recebe quando o dependente está numa escolha entre alternativas', () => {
    const outro = documento('Certificado', { grupos: [ou('g1')] });
    const tela = montar([documento(HISTORICO), peloArquivoDeOutro({ grupos: [ou('g1')] }), outro]);

    const usa = tela.querySelector('.documentos-da-inscricao__de-outro')?.closest('li');
    atalho(usa as HTMLElement)?.click();

    expect(document.activeElement).toBe(tela.querySelector('h4'));
  });

  it('sem o documento que recebe na lista, diz que o arquivo vem de outro item, sem atalho', () => {
    const [usa] = cartoes(montar([peloArquivoDeOutro()]));

    expect(frase(usa)).toBe('Usa o arquivo enviado em outro item deste formulário.');
    expect(atalho(usa)).toBeNull();
  });

  it('com a pessoa ainda não salva, o atalho leva o foco ao documento que recebe', () => {
    const daPessoa = { ocorrenciaId: 'o1' };
    const [doQueRecebe, doQueUsa] = cartoes(
      montar(
        [documento(HISTORICO, daPessoa), peloArquivoDeOutro(daPessoa)],
        ENVIO,
        new Set<string>(),
      ),
    );

    atalho(doQueUsa)?.click();

    expect(doQueRecebe.querySelector('insc-envio-do-documento')).toBeNull();
    expect(document.activeElement).toBe(doQueRecebe.querySelector('h4'));
  });

  it('sem saber quem apresenta o documento que recebe, não oferece atalho', () => {
    const semPessoa = { grupoCodigo: 'FAMILIA' };
    const [, doQueUsa] = cartoes(
      montar([documento(HISTORICO, semPessoa), peloArquivoDeOutro(semPessoa)]),
    );

    expect(frase(doQueUsa)).toBe('Usa o arquivo enviado em outro item deste formulário.');
    expect(atalho(doQueUsa)).toBeNull();
  });

  it('cada documento que usa o mesmo arquivo tem o seu texto e o seu atalho', () => {
    const [doQueRecebe, ...dosQueUsam] = cartoes(
      montar([
        documento(HISTORICO),
        peloArquivoDeOutro(),
        peloArquivoDeOutro({ exigenciaId: 'exigencia-da-cota' }),
      ]),
    );

    expect(dosQueUsam.map(frase)).toHaveLength(2);
    for (const cartao of dosQueUsam) {
      atalho(cartao)?.click();
      expect(document.activeElement).toBe(doQueRecebe.querySelector('h4'));
    }
  });

  /** A avaliação como a API a devolve: a situação é a mesma para as duas finalidades do arquivo. */
  const relida = (rotulo: 'Pendente' | 'Satisfeita', ...arquivos: ArquivoDoDocumento[]) => {
    const atendido = rotulo === 'Satisfeita';
    const situacao = { rotulo, variante: atendido ? 'success' : 'warning' } as const;
    const osDois = [documento(HISTORICO, { arquivos }), peloArquivoDeOutro()];
    return naTela(nestaFase(...osDois.map((d) => ({ ...d, situacao, atendido }))));
  };

  it('depois do envio e da troca do arquivo, atualiza a situação das duas finalidades', () => {
    const fixture = montarOBloco(entradasDoBloco(relida('Pendente'), ENVIO, null));
    const situacoesAposReler = (avaliacao: ReturnType<typeof relida>) => {
      fixture.componentRef.setInput('avaliacao', avaliacao);
      fixture.detectChanges();
      const etiquetas = bloco(fixture.nativeElement as HTMLElement).querySelectorAll(
        '.lista-de-documentos__situacao',
      );
      return [...etiquetas].map((etiqueta) => etiqueta.textContent?.trim());
    };
    const enviado = relida('Satisfeita', arquivoVerificado('primeiro'));
    const trocado = relida('Satisfeita', arquivoVerificado('segundo'));

    expect(situacoesAposReler(enviado)).toEqual(['Satisfeita', 'Satisfeita']);
    expect(situacoesAposReler(relida('Pendente'))).toEqual(['Pendente', 'Pendente']);
    expect(situacoesAposReler(trocado)).toEqual(['Satisfeita', 'Satisfeita']);
  });

  it('na lista que só informa, não fala de arquivo', () => {
    const tela = montar([documento(HISTORICO), peloArquivoDeOutro()], null);

    expect(tela.textContent).not.toContain('Usa o arquivo');
  });
});
