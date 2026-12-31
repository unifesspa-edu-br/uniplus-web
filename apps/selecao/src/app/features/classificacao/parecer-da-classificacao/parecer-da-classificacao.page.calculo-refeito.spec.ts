import { beforeEach, describe, expect, it } from 'vitest';
import {
  atualizar,
  botao,
  carregar,
  clicar,
  comParecer,
  configurarTela,
  confirmar,
  dialogo,
  escolherMotivo,
  inscricaoFavoravel,
  pedidoDaLista,
  pedidoDeParecer,
  recusar,
  responderLista,
  responderSituacao,
  situacaoDe,
  texto,
} from './parecer-da-classificacao.testing';

const CALCULO_SUBSTITUIDO = 'uniplus.selecao.classificacao.calculo_substituido';
const CALCULO_NOVO = situacaoDe({
  calculo: { id: 'calculo-2', numeroDoCalculo: 2, calculadoEm: '2026-12-23T13:00:00Z' },
  totais: { inscricoes: 1, comParecerQueVale: 0, semParecer: 0, parecerDeixouDeValer: 1 },
});

describe('parecer da classificação: cálculo refeito e pendências', () => {
  beforeEach(() => configurarTela());

  it('a inscrição com parecer que deixou de valer volta a precisar de parecer', async () => {
    const tela = await carregar([comParecer(inscricaoFavoravel('001'), 'DEIXOU_DE_VALER')]);

    expect(texto(tela)).toContain(
      'Deixou de valer: A classificação foi calculada de novo depois do parecer.',
    );
    expect(botao(tela, 'Parecer favorável nesta página (1)')).toBeTruthy();
    expect(botao(tela, 'Dar parecer')).toBeTruthy();
  });

  it('a inscrição com parecer que vale não entra no conjunto e pode ter o parecer alterado', async () => {
    const tela = await carregar([
      comParecer(inscricaoFavoravel('001'), 'VALE'),
      inscricaoFavoravel('002'),
    ]);

    expect(botao(tela, 'Parecer favorável nesta página (1)')).toBeTruthy();
    expect(botao(tela, 'Alterar parecer').getAttribute('aria-label')).toBe(
      'Alterar parecer da inscrição 2027-001',
    );
  });

  it('avisa, lê o cálculo novo e diz quantos pareceres deixaram de valer', async () => {
    const tela = await carregar([inscricaoFavoravel('001')]);
    await clicar(tela, 'Dar parecer');
    await escolherMotivo(tela, 'favoravel');
    await confirmar(tela);
    recusar(pedidoDeParecer(tela), 409, CALCULO_SUBSTITUIDO);
    await atualizar(tela);
    recusar(pedidoDaLista(tela), 409, CALCULO_SUBSTITUIDO);
    await atualizar(tela);
    await responderSituacao(tela, [CALCULO_NOVO]);
    await responderLista(tela, [comParecer(inscricaoFavoravel('001'), 'DEIXOU_DE_VALER')]);

    expect(dialogo(tela).textContent).toContain('A classificação foi calculada de novo');
    expect(tela.fixture.nativeElement.querySelector('sel-resumo-do-parecer').textContent).toContain(
      'A lista foi lida outra vez',
    );
    expect(texto(tela)).toMatch(/Parecer deixou de valer\s*1/);
    expect(texto(tela)).toContain('Cálculo nº 2');
  });

  it('usa o sentido favorável da API mesmo com eliminação em um dos cursos', async () => {
    const [fisica] = inscricaoFavoravel('001').cursos;
    const quimica = { ...fisica, ofertaCursoOrigemId: 'quimica', opcao: 2, nome: 'Química' };
    const cursos = [{ ...fisica, eliminada: true }, quimica];
    const tela = await carregar([{ ...inscricaoFavoravel('001'), cursos }]);

    expect(texto(tela)).toContain('1ª opção: Física (com eliminação neste curso)');
    expect(() => botao(tela, 'Parecer desfavorável')).toThrow();
    await clicar(tela, 'Dar parecer');
    expect(dialogo(tela).textContent).toContain('Parecer pelo cálculo: Favorável');
    expect(dialogo(tela).querySelector('textarea')).toBeNull();
  });
});
