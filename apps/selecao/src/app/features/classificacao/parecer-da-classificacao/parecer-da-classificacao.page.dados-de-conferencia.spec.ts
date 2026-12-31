import { beforeEach, describe, expect, it } from 'vitest';
import {
  carregar,
  clicar,
  configurarTela,
  cursoClassificado,
  dialogo,
  inscricaoDesfavoravel,
  inscricaoFavoravel,
} from './parecer-da-classificacao.testing';

const CLASSIFICADA = { ...inscricaoFavoravel('001'), cursos: [cursoClassificado()] };

function textoDe(elemento: Element): string {
  return elemento.textContent?.replace(/\s+/g, ' ') ?? '';
}

describe('parecer da classificação: dados de conferência', () => {
  beforeEach(() => configurarTela());

  it('mostra na lista a posição, as notas, o desempate e o empate de quem foi classificado', async () => {
    const tela = await carregar([CLASSIFICADA]);

    const cursos = textoDe(tela.fixture.nativeElement.querySelector('td[data-label="Cursos"]'));
    expect(cursos).toContain('Posição: 12º');
    expect(cursos).toContain('Nota final: 740,5');
    expect(cursos).toContain('Nota sem acréscimo: 700,25');
    expect(cursos).toContain('Desempate: Maior nota em área (Redação)');
    expect(cursos).toContain('Empate sem critério nº 3');
  });

  it('mantém o aviso de eliminação e as causas, sem escrever zero', async () => {
    const tela = await carregar([inscricaoDesfavoravel('001')]);

    const linha = tela.fixture.nativeElement.querySelector('tbody tr') as HTMLElement;
    const curso = linha.querySelector('td[data-label="Cursos"] > ul > li') as HTMLElement;
    expect(textoDe(curso)).toContain('(com eliminação neste curso)');
    const dados = Array.from(curso.querySelectorAll('li'), (dado) => dado.textContent?.trim());
    expect(dados).toEqual(['Sem posição', 'Sem nota']);
    expect(textoDe(linha)).toContain('Redação abaixo do mínimo (falta)');
    expect(textoDe(linha)).not.toMatch(/(Posição|Nota final): 0/);
  });

  it('mostra os mesmos dados no diálogo de um só parecer', async () => {
    const tela = await carregar([CLASSIFICADA]);

    await clicar(tela, 'Dar parecer');

    expect(textoDe(dialogo(tela))).toContain('1ª opção: Física');
    expect(textoDe(dialogo(tela))).toContain('Nota final: 740,5');
    expect(textoDe(dialogo(tela))).toContain('Empate sem critério nº 3');
  });

  it('não mostra dados de uma pessoa no parecer em conjunto', async () => {
    const tela = await carregar([
      CLASSIFICADA,
      { ...inscricaoFavoravel('002'), cursos: [cursoClassificado()] },
    ]);

    await clicar(tela, 'Parecer favorável nesta página (2)');

    expect(textoDe(dialogo(tela))).not.toContain('Nota final');
    expect(textoDe(dialogo(tela))).not.toContain('Física');
  });
});
