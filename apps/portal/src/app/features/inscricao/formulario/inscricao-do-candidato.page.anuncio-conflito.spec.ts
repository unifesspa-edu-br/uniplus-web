import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { of } from 'rxjs';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import {
  CenarioDaInscricao,
  botao,
  campoDe,
  inscricao,
  ok,
  problema,
} from './inscricao-do-candidato.page.testing';

describe('anúncio do conflito', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => (cenario = CenarioDaInscricao.preparar()));
  afterEach(() => cenario.encerrar());

  it('anuncia uma vez o texto final com a orientação para as edições divergentes', async () => {
    const tela = await cenario.abrir();
    const textos = observarAnuncios(tela);
    prepararConflitoComEdicao(tela, cenario);

    await cenario.clicar(botao(tela, 'Salvar rascunho'));

    expect(textos).toEqual([
      'Recarregamos a inscrição. Outra janela alterou suas respostas. Confira e tente novamente. Confira a lista de 1 item.',
    ]);
  });

  it('anuncia novamente um conflito com o mesmo texto após reler a revisão', async () => {
    const tela = await cenario.abrir();
    const textos = observarAnuncios(tela);
    const gravacao = cenario.fixture.debugElement.injector.get(GravacaoDaInscricao);
    cenario.servico.obter = () => ok(cenario.servico.inscricao);

    await relerComResposta('Outra resposta', cenario, gravacao);
    await relerComResposta('Mais uma resposta', cenario, gravacao);

    const texto =
      'Recarregamos a inscrição. Outra janela alterou suas respostas. Confira e tente novamente.';
    expect(textos).toEqual([texto, '', texto]);
  });
});

function observarAnuncios(tela: HTMLElement): string[] {
  const regiao = tela.querySelector('p.sr-only[aria-live="polite"]');
  if (!regiao) throw new Error('Região de anúncio não encontrada');
  const textos: string[] = [];
  new MutationObserver((mutacoes) => {
    mutacoes.forEach((_, indice) => {
      textos.push(mutacoes[indice + 1]?.oldValue ?? regiao.textContent ?? '');
    });
  }).observe(regiao, { characterData: true, characterDataOldValue: true, subtree: true });
  return textos;
}

function prepararConflitoComEdicao(tela: HTMLElement, cenario: CenarioDaInscricao): void {
  campoDe(tela, 'NOME').value = 'Resposta da tela';
  campoDe(tela, 'NOME').dispatchEvent(new Event('input'));
  cenario.fixture.detectChanges();
  cenario.servico.salvar = () => of(problema(412, 'uniplus.selecao.inscricao.precondicao_falhou'));
  cenario.servico.inscricao = inscricao({ respostas: { NOME: 'Outra resposta' } });
}

async function relerComResposta(
  resposta: string,
  cenario: CenarioDaInscricao,
  gravacao: GravacaoDaInscricao,
): Promise<void> {
  cenario.servico.inscricao = inscricao({ respostas: { NOME: resposta } });
  gravacao.relerARevisao().subscribe();
  cenario.fixture.detectChanges();
  await Promise.resolve();
  await cenario.atenderOFormulario();
}
