import type { ArquivoDoDocumentoDoResultadoDto } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  comDocumento,
  documento,
  SEM_CALCULO,
} from './resultado-da-classificacao/resultado-da-classificacao.page.testing';
import {
  item,
  POLITICA,
  problema,
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  tick,
} from './publicar-documento.component.testing';

describe('Política ao publicar o resultado', () => {
  let tela: TelaDePublicarDocumento;
  const rota = ROTA_PRODUTO.replace('/publicacoes', '/impedimentos-da-publicacao');
  const rotaDocumento = ROTA_PRODUTO.replace(
    '/publicacoes',
    '/documentos-do-resultado/documento-1',
  );

  beforeEach(() => {
    tela = new TelaDePublicarDocumento();
  });
  afterEach(() => tela.controller.verify());

  async function abrir(): Promise<void> {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: POLITICA,
      corrigido: null,
    });
  }

  function listas(): string[][] {
    return Array.from(tela.host.querySelectorAll('sel-politica-de-divulgacao ul')).map((lista) =>
      Array.from(lista.querySelectorAll('li')).map((li) => li.textContent?.trim() ?? ''),
    );
  }

  async function responderDocumento(
    arquivos: (ReturnType<typeof documento>['arquivos'][number] &
      Pick<ArquivoDoDocumentoDoResultadoDto, 'colunas'>)[],
  ): Promise<void> {
    tela.controller.expectOne(rota).flush(comDocumento('PRONTO'));
    await tick();
    tela.controller.expectOne(rotaDocumento).flush({ ...documento('PRONTO', 'Pronto'), arquivos });
    await tick();
    tela.fixture.detectChanges();
  }

  it('mostra os dois grupos da lista gerada', async () => {
    await abrir();
    const arquivo = documento('PRONTO', 'Pronto').arquivos[0];
    await responderDocumento([
      {
        ...arquivo,
        colunas: [
          { cabecalho: 'Inscrição', identificaPessoa: true },
          { cabecalho: 'Nota', identificaPessoa: false },
        ],
      },
    ]);
    expect(listas()).toEqual([['Número de inscrição'], ['Inscrição'], ['Nota']]);
    expect(tela.host.textContent).toContain('Dados que identificam a pessoa na lista gerada');
    expect(tela.host.textContent).toContain('Colunas do resultado na lista gerada');
  });

  it('reúne as colunas de PDF e planilha sem repetir e na ordem', async () => {
    await abrir();
    const arquivo = documento('PRONTO', 'Pronto').arquivos[0];
    await responderDocumento([
      {
        ...arquivo,
        colunas: [
          { cabecalho: 'Inscrição', identificaPessoa: true },
          { cabecalho: 'Situação', identificaPessoa: false },
          { cabecalho: 'Nota', identificaPessoa: false },
        ],
      },
      {
        ...arquivo,
        formato: { codigo: 'ODS', rotulo: 'ODS' },
        colunas: [
          { cabecalho: 'Inscrição', identificaPessoa: true },
          { cabecalho: 'Curso', identificaPessoa: false },
          { cabecalho: 'Nota', identificaPessoa: false },
        ],
      },
    ]);
    expect(listas()).toEqual([
      ['Número de inscrição'],
      ['Inscrição'],
      ['Situação', 'Nota', 'Curso'],
    ]);
    expect(tela.host.textContent).toContain('Um arquivo pode não trazer todas.');
  });

  it('mostra somente o edital para documento enviado', async () => {
    await abrir();
    tela.controller.expectOne(rota).flush(SEM_CALCULO);
    await tick();
    tela.fixture.detectChanges();
    expect(listas()).toEqual([['Número de inscrição']]);
  });

  it('não mostra colunas durante a leitura', async () => {
    await abrir();
    expect(tela.host.textContent).toContain('Lendo a lista gerada.');
    expect(listas()).toEqual([['Número de inscrição']]);
    tela.controller.expectOne(rota).flush(SEM_CALCULO);
    await tick();
  });

  it('não mostra colunas quando a leitura falha', async () => {
    await abrir();
    const falha = problema(500, 'indisponivel', 'Indisponível');
    tela.controller.expectOne(rota).flush(falha.body, falha.opts);
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.textContent).toContain('Não foi possível ler a lista gerada.');
    expect(listas()).toEqual([['Número de inscrição']]);
  });

  it.each(['nulas', 'sem arquivos'])('não mostra grupos com colunas %s', async (caso) => {
    await abrir();
    const arquivo = documento('PRONTO', 'Pronto').arquivos[0];
    await responderDocumento(caso === 'nulas' ? [{ ...arquivo, colunas: null }] : []);
    expect(listas()).toEqual([['Número de inscrição']]);
  });
});
