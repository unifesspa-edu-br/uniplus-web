import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { fase, ID_CPF, ID_HOMOLOGACAO } from './fase.testing';
import { umaNorma, usarFase, type ContextoDaFase } from './fase-passo.testing';

describe('Exigências do mesmo tipo na fase', () => {
  let tela: ContextoDaFase;
  usarFase((contexto) => {
    tela = contexto;
  });

  function acrescentar(): string {
    tela.documentos().escolherDocumento(ID_CPF);
    tela.documentos().acrescentarDocumento();
    tela.detectar();
    const ultima = tela.exigencias().declaracoesDaFase().at(-1);
    if (ultima === undefined) throw new Error('Exigência não encontrada');
    return ultima.identificadorNoRascunho;
  }

  it('mantém o tipo no seletor e abre e foca a nova exigência', () => {
    tela.comCronograma(fase({}));
    const primeira = acrescentar();
    tela.documentos().alternarEdicao(primeira, false);
    const segunda = acrescentar();
    expect(segunda).not.toBe(primeira);
    expect(
      tela
        .documentos()
        .documentosDisponiveis()
        .flatMap((grupo) => grupo.options),
    ).toContainEqual(expect.objectContaining({ value: ID_CPF }));
    expect(tela.documentos().emEdicao(primeira)).toBe(false);
    expect(tela.documentos().emEdicao(segunda)).toBe(true);
    expect(document.activeElement?.id).toBe(`fase-AVALIACAO-doc-linha-${segunda}`);
  });

  it('identifica cada exigência na linha, no botão e na confirmação sem violações axe', async () => {
    tela.comCronograma(fase({}));
    const primeira = acrescentar();
    acrescentar();
    tela.detectar();
    const nomes = tela
      .documentos()
      .resumos()
      .map((resumo) => resumo.nome);
    expect(nomes[0]).toContain('(1º de 2)');
    expect(nomes[1]).toContain('(2º de 2)');
    expect(tela.linhas()[0].textContent).toContain(nomes[0]);
    expect(tela.nativo.querySelector(`[aria-label="Remover ${nomes[1]}"]`)).not.toBeNull();
    tela.documentos().removerDocumento(primeira, tela.nativo);
    tela.detectar();
    expect(tela.nativo.textContent).toContain(`A exigência do documento ${nomes[0]} será removida`);
    const resultado = await axe.run(tela.nativo, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });
    expect(resultado.violations).toEqual([]);
  });

  it('nomeia as regiões de modelo dos dois editores sem violações axe', async () => {
    tela.comCronograma(fase({}));
    acrescentar();
    acrescentar();
    tela.detectar();
    const regioes = [...tela.nativo.querySelectorAll('sel-modelo-ativo section')];
    expect(regioes.map((regiao) => regiao.getAttribute('aria-label'))).toEqual([
      'Modelo do documento: CPF (1º de 2)',
      'Modelo do documento: CPF (2º de 2)',
    ]);
    const resultado = await axe.run(tela.nativo, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });
    expect(resultado.violations).toEqual([]);
  });

  it('distingue exigências repetidas ao escolher documentos para um grupo', () => {
    tela.comCronograma(fase({}));
    acrescentar();
    acrescentar();
    const combinar = [...tela.nativo.querySelectorAll('button')].find((botao) =>
      botao.textContent?.includes('Combinar documentos'),
    );
    combinar?.click();
    tela.detectar();
    const grupo = tela.nativo.querySelector('sel-edicao-de-grupos');
    expect(grupo?.textContent).toContain('CPF (1º de 2)');
    expect(grupo?.textContent).toContain('CPF (2º de 2)');
  });

  it('mantém público, entrega, formulário e norma independentes ao editar e remover', () => {
    tela.comCronograma(fase({}));
    const primeira = acrescentar();
    const segunda = acrescentar();
    const antes = tela.exigencias().exigenciaDoDocumento(segunda);
    const alteracao = {
      aplicabilidade: 'CONDICIONAL',
      condicoes: [{ clausula: 0, dado: 'RENDA', operador: 'IGUAL', valor: 'SIM' }],
      obrigatorio: false,
      formularioCodigo: 'INSCRICAO',
      basesLegais: [umaNorma({ referencia: 'Edital, item 2' })],
    };
    tela.exigencias().escreverExigencia(primeira, alteracao);
    expect(tela.exigencias().exigenciaDoDocumento(primeira)).toMatchObject(alteracao);
    expect(tela.exigencias().exigenciaDoDocumento(segunda)).toEqual(antes);
    tela.exigencias().alternarExigencia(primeira, false);
    expect(tela.exigencias().declaracoesDaFase()).toHaveLength(1);
    expect(tela.exigencias().exigenciaDoDocumento(segunda)).toEqual(antes);
  });

  it('preserva a outra exigência ao remover uma de dentro de um grupo', () => {
    tela.comCronograma(fase({}));
    const primeira = acrescentar();
    const segunda = acrescentar();
    const documentos = tela.store.draft().documentos;
    const [uma, outra] = documentos.regrasDeComprovacao;
    tela.store.patchSection('documentos', {
      ...documentos,
      regrasDeComprovacao: [
        {
          ...uma,
          identificadorNoRascunho: 'grupo',
          forma: 'QUANTIDADE_MINIMA_DE_ITENS',
          documento: null,
          quantidadeMinima: 1,
          itens: [uma, outra],
        },
      ],
    });
    const antes = tela.exigencias().exigenciaDoDocumento(segunda);
    tela.detectar();
    const nomes = tela
      .documentos()
      .resumos()
      .map((resumo) => resumo.nome);
    tela.documentos().removerDocumento(primeira, tela.nativo);
    tela.detectar();
    expect(tela.nativo.textContent).toContain(`um só documento: ${nomes[1]}`);
    tela.exigencias().alternarExigencia(primeira, false);
    expect(
      tela
        .exigencias()
        .declaracoesDaFase()
        .map((item) => item.identificadorNoRascunho),
    ).toEqual([segunda]);
    expect(tela.exigencias().exigenciaDoDocumento(segunda)).toEqual(antes);
  });
  it('preserva a exigência global ao acrescentar outra e explica a opção indisponível', async () => {
    tela.comCronograma(fase({}));
    const primeira = acrescentar();
    tela.exigencias().valerEmTodasAsFases(primeira);
    acrescentar();
    tela.detectar();
    expect(tela.store.draft().documentos.emTodasAsFases).not.toContain(ID_CPF);
    expect(tela.exigencias().declaracoesDaFase()).toHaveLength(2);
    expect(
      [...tela.nativo.querySelectorAll('[role="status"]')].some(
        (regiao) =>
          regiao.textContent?.includes('agora é configurado em cada fase') &&
          !regiao.classList.contains('sr-only') &&
          !regiao.hasAttribute('hidden'),
      ),
    ).toBe(true);
    const opcao = tela.nativo.querySelector<HTMLOptionElement>('option[value="todas"]');
    expect(opcao?.disabled).toBe(true);
    const seletor = opcao?.closest('select');
    const descricao = seletor?.getAttribute('aria-describedby');
    expect(descricao && document.getElementById(descricao)?.textContent).toContain(
      'há mais de uma exigência',
    );
    const resultado = await axe.run(seletor?.closest('sel-eixo-alcance') as HTMLElement, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });
    expect(resultado.violations).toEqual([]);
  });
  it('preserva a herdada quando a fase foi criada depois da escolha global', () => {
    tela.comCronograma(fase({}));
    const primeira = acrescentar();
    tela.exigencias().escreverExigencia(primeira, { obrigatorio: false });
    tela.exigencias().valerEmTodasAsFases(primeira);
    const cronograma = tela.store.draft().cronograma;
    const nova = fase({ tipoFaseId: ID_HOMOLOGACAO, codigo: 'HOMOLOGACAO_INSCRICOES', ordem: 2 });
    tela.store.patchSection('cronograma', { ...cronograma, fases: [...cronograma.fases, nova] });
    tela.abrirFase(ID_HOMOLOGACAO);
    acrescentar();
    const declaracoes = tela.exigencias().declaracoesDaFase();
    expect(declaracoes).toHaveLength(2);
    expect(declaracoes[0].documento.obrigatorio).toBe(false);
    expect(tela.store.draft().documentos.regrasDeComprovacao).toHaveLength(3);
  });

  it('materializa o alcance antes de retirar do grupo um documento do mesmo tipo', () => {
    tela.comCronograma(fase({}));
    const primeira = acrescentar();
    acrescentar();
    const documentos = tela.store.draft().documentos;
    const [solta, item] = documentos.regrasDeComprovacao;
    tela.store.patchSection('documentos', {
      ...documentos,
      emTodasAsFases: [ID_CPF],
      regrasDeComprovacao: [
        solta,
        {
          ...item,
          identificadorNoRascunho: 'grupo',
          forma: 'TODOS_OS_ITENS',
          documento: null,
          itens: [item, { ...item, identificadorNoRascunho: 'outro' }],
        },
      ],
    });
    tela.detectar();
    [...tela.nativo.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Combinar documentos'))
      ?.click();
    tela.detectar();
    tela.nativo.querySelector<HTMLButtonElement>('sel-grupo-de-documentos li button')?.click();
    tela.detectar();
    const aviso = tela.nativo.querySelector('sel-edicao-de-grupos [role="status"]');
    expect(aviso?.textContent).toContain('Documento retirado do grupo.');
    expect(aviso?.textContent).toContain('CPF agora é configurado em cada fase');
    expect(aviso?.classList.contains('sr-only')).toBe(false);
    expect(tela.store.draft().documentos.emTodasAsFases).not.toContain(ID_CPF);
    expect(
      tela
        .exigencias()
        .declaracoesDaFase()
        .filter((d) => d.grupo === null),
    ).toHaveLength(2);
    expect(tela.exigencias().exigenciaDoDocumento(primeira)).toEqual(solta.documento);
  });
});
