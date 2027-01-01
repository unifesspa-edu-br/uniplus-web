import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, type ParamMap } from '@angular/router';
import { MotivoDoAcessoNegadoService } from '@uniplus/shared-auth/bootstrap';
import type { BehaviorSubject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import {
  URL_DA_SITUACAO,
  abrirTela,
  atualizar,
  botao,
  carregar,
  clicar,
  configurarTela,
  confirmar,
  cursoClassificado,
  dialogo,
  escolherMotivo,
  inscricaoDesfavoravel,
  inscricaoFavoravel,
  pedidoDaLista,
  pedidoDeParecer,
  recusar,
  responderLista,
  responderSituacao,
  situacaoDe,
  texto,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

const TEXTO_DO_EMPATE =
  'Nenhum parecer pode ser registrado neste cálculo. As pessoas empatadas que a sua banca avalia aparecem na lista com «Empate sem critério». O parecer só poderá ser dado quando houver um novo cálculo que chegue ao fim.';

describe('parecer da classificação: o que a tela mostra', () => {
  it('pede primeiro as inscrições que precisam de parecer, do cálculo da situação', async () => {
    configurarTela();
    const tela = await abrirTela();
    await responderSituacao(tela);

    const pedido = pedidoDaLista(tela);
    expect(pedido.request.params.get('calculoId')).toBe('calculo-1');
    expect(pedido.request.params.get('situacaoDoParecer')).toBe('PENDENTE');
    expect(pedido.request.params.get('include_total')).toBe('true');
    expect(pedido.request.params.has('sentido')).toBe(false);
    pedido.flush([]);
    tela.http.verify();
  });

  it('mostra número, sentido e causas na ordem da API, e os totais', async () => {
    configurarTela();
    const tela = await carregar([inscricaoDesfavoravel('001')]);

    const linha = tela.fixture.nativeElement.querySelector('tbody tr').textContent;
    expect(linha).toContain('2027-001');
    expect(linha).toContain('Desfavorável');
    expect(linha.indexOf('Redação abaixo')).toBeLessThan(linha.indexOf('Nota zero'));
    expect(linha).toContain('1ª opção: Física (com eliminação neste curso)');
    expect(linha).toContain('Sem parecer');
    expect(texto(tela)).toContain('Cálculo nº 1');
    expect(texto(tela)).toContain('Banca avaliadora');
  });

  it('mostra o nome como a API o envia e, sem ele, só o número', async () => {
    configurarTela();
    const tela = await carregar([
      { ...inscricaoFavoravel('001'), nome: 'Pessoa de Teste' },
      inscricaoFavoravel('002'),
    ]);

    const [comNome, semNome] = tela.fixture.nativeElement.querySelectorAll(
      'td[data-label="Inscrição"]',
    ) as NodeListOf<HTMLElement>;
    expect(comNome.textContent?.replace(/\s+/g, ' ').trim()).toBe('2027-001 Pessoa de Teste');
    expect(semNome.textContent?.trim()).toBe('2027-002');
  });

  it('diz o motivo do parecer que deixou de valer e que há texto, sem mostrá-lo', async () => {
    configurarTela();
    const tela = await carregar([
      {
        ...inscricaoFavoravel('001'),
        parecer: {
          id: 'parecer',
          situacao: { codigo: 'DEIXOU_DE_VALER', rotulo: 'Deixou de valer' },
          motivoDeNaoValer: { codigo: 'CALCULO_REFEITO', rotulo: 'Texto da API sobre o motivo' },
          motivo: situacaoDe().motivos[0],
          itensDescumpridos: ['3.8', '9.2.1'],
          temTextoComplementar: true,
          decididoEm: '2026-12-23T12:00:00Z',
          decididoPorNome: 'Pessoa da Banca',
        },
      },
    ]);

    expect(texto(tela)).toContain('Deixou de valer: Texto da API sobre o motivo.');
    expect(texto(tela)).toContain('Favorável: Cálculo confere');
    expect(texto(tela)).toContain('Itens do edital: 3.8, 9.2.1');
    expect(texto(tela)).toContain('Há texto complementar.');
    expect(texto(tela)).not.toContain('Pessoa da Banca');
  });

  it('não pede inscrições enquanto não há cálculo', async () => {
    configurarTela();
    const tela = await abrirTela();
    await responderSituacao(tela, [
      situacaoDe({
        situacao: { codigo: 'NAO_CALCULADA', rotulo: 'Classificação ainda não calculada' },
        calculo: null,
        aceitaParecer: false,
        totais: null,
      }),
    ]);

    expect(texto(tela)).toContain('Ainda não há o que avaliar');
    expect(texto(tela)).toContain('Classificação ainda não calculada');
    expect(tela.fixture.nativeElement.querySelector('sel-tabela-do-parecer')).toBeNull();
    tela.http.verify();
  });

  it('mostra o motivo da API e deixa os botões indisponíveis, com a explicação', async () => {
    configurarTela();
    const tela = await carregar(
      [inscricaoFavoravel('001')],
      situacaoDe({
        aceitaParecer: false,
        motivoDeNaoAceitar: {
          codigo: 'uniplus.selecao.classificacao.calculo_substituido',
          mensagem: 'O edital foi retificado depois do cálculo.',
        },
      }),
    );

    for (const rotulo of ['Dar parecer', 'Parecer favorável nesta página']) {
      const acao = botao(tela, rotulo);
      expect(acao.getAttribute('aria-disabled')).toBe('true');
      const explicacao = tela.fixture.nativeElement.querySelector(
        `#${acao.getAttribute('aria-describedby')}`,
      );
      expect(explicacao.textContent).toContain('O edital foi retificado depois do cálculo.');
      expect(explicacao.textContent).not.toContain(TEXTO_DO_EMPATE);
      await clicar(tela, rotulo);
    }
    expect(dialogo(tela)).toBeNull();
  });

  it('no cálculo interrompido por empate, explica o que a banca pode fazer e liga os botões ao aviso', async () => {
    configurarTela();
    const tela = await carregar(
      [
        { ...inscricaoFavoravel('001'), cursos: [cursoClassificado({ empateSemCriterio: 1 })] },
        { ...inscricaoFavoravel('002'), cursos: [cursoClassificado({ empateSemCriterio: 1 })] },
      ],
      situacaoDe({
        situacao: {
          codigo: 'INTERROMPIDA_POR_EMPATE',
          rotulo: 'Classificação interrompida por empate na última vaga',
        },
        aceitaParecer: false,
        motivoDeNaoAceitar: {
          codigo: 'uniplus.selecao.classificacao.calculo_nao_chegou_ao_fim',
          mensagem:
            'Há 1 curso(s) com empate sem decisão na última vaga e 3 vaga(s) não calculada(s).',
        },
      }),
    );

    const conteudo = texto(tela);
    expect(conteudo).toContain(
      'Há 1 curso(s) com empate sem decisão na última vaga e 3 vaga(s) não calculada(s).',
    );
    expect(conteudo).toContain(TEXTO_DO_EMPATE);
    expect(conteudo).toContain('Empate sem critério nº 1');
    for (const rotulo of ['Dar parecer', 'Parecer favorável nesta página']) {
      const acao = botao(tela, rotulo);
      expect(acao.getAttribute('aria-disabled')).toBe('true');
      const explicacao = tela.fixture.nativeElement.querySelector(
        `#${acao.getAttribute('aria-describedby')}`,
      );
      expect(explicacao.textContent).toContain(TEXTO_DO_EMPATE);
      expect(explicacao.textContent).not.toMatch(/Marlene|Helena|2027-/);
    }
  });

  it('não oferece parecer quando o resultado já foi publicado', async () => {
    configurarTela();
    const tela = await carregar(
      [inscricaoFavoravel('001')],
      situacaoDe({ resultadoPublicado: true, aceitaParecer: false }),
    );

    expect(texto(tela)).toContain('O resultado desta etapa já foi publicado');
    const botoes = tela.fixture.nativeElement.querySelectorAll(
      'table button',
    ) as NodeListOf<HTMLButtonElement>;
    expect(Array.from(botoes, (botao) => botao.getAttribute('aria-label'))).toEqual([
      'Ver os dados da inscrição 2027-001',
    ]);
    expect(tela.fixture.nativeElement.querySelector('sel-acoes-do-parecer')).toBeNull();
  });

  it('não reúne no parecer desfavorável inscrições com causas diferentes', async () => {
    configurarTela();
    const tela = await carregar([
      inscricaoDesfavoravel('001', 'falta'),
      inscricaoDesfavoravel('002', 'redacao'),
    ]);

    const acao = botao(tela, 'Parecer desfavorável nesta página (2)');
    expect(acao.getAttribute('aria-disabled')).toBe('true');
    expect(texto(tela)).toContain('as inscrições precisam ter as mesmas causas');
    await clicar(tela, 'Parecer desfavorável nesta página');
    expect(dialogo(tela)).toBeNull();
  });

  it('com o filtro sem inscrições, oferece mostrar todas', async () => {
    configurarTela();
    const tela = await carregar([]);

    await clicar(tela, 'Mostrar todas as inscrições');

    const pedido = pedidoDaLista(tela);
    expect(pedido.request.params.has('situacaoDoParecer')).toBe(false);
    pedido.flush([]);
  });

  it('lê outra vez a situação quando a lista diz que o cálculo foi substituído', async () => {
    configurarTela();
    const tela = await abrirTela();
    await responderSituacao(tela);
    recusar(pedidoDaLista(tela), 409, 'uniplus.selecao.classificacao.calculo_substituido');
    await atualizar(tela);

    await responderSituacao(tela, [
      situacaoDe({
        calculo: { id: 'calculo-2', numeroDoCalculo: 2, calculadoEm: '2026-12-23T13:00:00Z' },
      }),
    ]);

    expect(texto(tela)).toContain('A classificação foi calculada de novo');
    expect(pedidoDaLista(tela).request.params.get('calculoId')).toBe('calculo-2');
  });

  it('a leitura recusada por designação trocada tira as ações e pede para atualizar', async () => {
    configurarTela();
    const tela = await abrirTela();
    await responderSituacao(tela);

    recusar(pedidoDaLista(tela), 409, 'uniplus.selecao.ato_da_banca.designacao_mudou');
    await atualizar(tela);

    expect(texto(tela)).toContain('Atualize a lista para continuar.');
    expect(texto(tela)).not.toContain('Parecer favorável nesta página');
  });

  it('o aviso de um processo não passa para o outro na mesma rota', async () => {
    configurarTela();
    const tela = await abrirTela();
    await responderSituacao(tela);
    recusar(pedidoDaLista(tela), 409, 'uniplus.selecao.ato_da_banca.designacao_mudou');
    await atualizar(tela);

    const parametros = TestBed.inject(ActivatedRoute).paramMap as BehaviorSubject<ParamMap>;
    parametros.next(convertToParamMap({ id: 'outro', faseId: 'fase', bancaId: 'banca' }));
    await atualizar(tela);

    expect(texto(tela)).not.toContain('Atualize a lista para continuar.');
  });

  it('com dois resultados, lê a lista do resultado escolhido', async () => {
    configurarTela();
    const tela = await abrirTela();
    const definitivo = situacaoDe({
      produtoId: 'definitivo',
      nome: 'Resultado definitivo',
      calculo: { id: 'calculo-9', numeroDoCalculo: 9, calculadoEm: '2026-12-23T13:00:00Z' },
    });
    await responderSituacao(tela, [situacaoDe(), definitivo]);
    await responderLista(tela, []);

    const select = tela.fixture.nativeElement.querySelector(
      'sel-resumo-do-parecer select',
    ) as HTMLSelectElement;
    select.value = 'definitivo';
    select.dispatchEvent(new Event('change'));
    await atualizar(tela);

    expect(pedidoDaLista(tela).request.params.get('calculoId')).toBe('calculo-9');
  });

  it('leva ao acesso negado quem não pode dar o parecer, sem ler nada', async () => {
    configurarTela(SEM_CAPACIDADES);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const registrar = vi.spyOn(TestBed.inject(MotivoDoAcessoNegadoService), 'registrar');

    const tela: TelaDeTeste = await abrirTela();

    expect(registrar).toHaveBeenCalledWith(
      'Você não tem acesso ao parecer da classificação desta banca.',
    );
    expect(navegar).toHaveBeenCalled();
    tela.http.expectNone(URL_DA_SITUACAO);
  });

  it('não abre o parecer em conjunto enquanto a lista seguinte não chega', async () => {
    configurarTela();
    const tela = await abrirTela();
    await responderSituacao(tela);
    pedidoDaLista(tela).flush([inscricaoFavoravel('001'), inscricaoFavoravel('002')], {
      headers: { Link: '</api/x?cursor=p2>; rel="next"' },
    });
    await atualizar(tela);
    await clicar(tela, 'Próximo');
    const emConjunto = 'Parecer favorável nesta página (2)';

    expect(botao(tela, emConjunto).getAttribute('aria-disabled')).toBe('true');
    await clicar(tela, emConjunto);

    expect(dialogo(tela)).toBeNull();
  });

  it('anuncia a conclusão registrada e, na página seguinte, só o carregamento', async () => {
    configurarTela();
    const tela = await carregar([inscricaoFavoravel('001')], situacaoDe());
    const regiao = (): string =>
      tela.fixture.nativeElement
        .querySelector('#estado-da-lista-de-pareceres')
        ?.textContent.replace(/\s+/g, ' ')
        .trim() ?? '';
    await clicar(tela, 'Dar parecer');
    await escolherMotivo(tela, 'favoravel');
    await confirmar(tela);
    pedidoDeParecer(tela).flush({
      quantidadeDePareceres: 1,
      decididoEm: '2026-12-23T12:00:00Z',
    });
    await atualizar(tela);
    pedidoDaLista(tela).flush([inscricaoFavoravel('001')], {
      headers: { Link: '</api/x?cursor=p2>; rel="next"', 'X-Total-Count': '2' },
    });
    await responderSituacao(tela);
    expect(regiao()).toBe('1 parecer registrado.');

    await clicar(tela, 'Próximo');
    expect(regiao()).toBe('Carregando inscrições');
    pedidoDaLista(tela).flush([inscricaoFavoravel('002')], {
      headers: { 'X-Total-Count': '2' },
    });
    await atualizar(tela);
    expect(regiao()).not.toContain('parecer registrado');
  });
});
