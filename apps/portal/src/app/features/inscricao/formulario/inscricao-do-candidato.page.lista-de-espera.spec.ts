import { DOIS_FORMULARIOS, RESPONDIDA_NOS_DOIS } from './formularios-da-inscricao.testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  botao,
  botaoDeEnvio,
  CenarioDaInscricao,
  inscricao,
  MEDICINA,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('lista de espera na inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  it('sem curso escolhido não anuncia quantidade nem referencia ajuda ausente', async () => {
    const anterior = inscricao({ ofertaCursoId: null });
    cenario.servico.ofertas = [MEDICINA, { id: 'outra', nome: 'Outra oferta' }];
    cenario.servico.inscricao = {
      ...anterior,
      escolhasDeCurso: { ...anterior.escolhasDeCurso, indicaCursoDaListaDeEspera: true },
    };
    const tela = await cenario.abrir();
    const grupo = tela.querySelector('[role=radiogroup]');
    expect(grupo?.textContent).not.toContain('Você escolheu um só curso');
    expect(grupo?.querySelector('#lista-ajuda')).toBeNull();
    expect(grupo?.getAttribute('aria-describedby')).toBeNull();
  });

  it('mostra legenda, ajuda e alternativas sem marcação com uma oferta', async () => {
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, indicaCursoDaListaDeEspera: true });
    const tela = await cenario.abrir();
    const grupo = tela.querySelector('[role="radiogroup"][aria-describedby="lista-ajuda"]');
    expect(grupo?.querySelector('legend')?.textContent).toContain(
      'Caso não seja classificado(a) na 1ª chamada, em qual curso você deseja ficar na lista de espera, com futura manifestação de interesse?',
    );
    expect(grupo?.textContent).toContain(`Apenas ${MEDICINA.nome}`);
    expect(grupo?.querySelectorAll('input[type=radio]').length).toBe(1);
    expect(grupo?.querySelector('input:checked')).toBeNull();
    await cenario.clicar(botao(tela, 'Avançar para'));
    expect(tela.querySelector('#lista-erro')?.textContent).toContain('Falta responder');
  });

  it('ao tentar avançar sem resposta, volta à pergunta e a focaliza', async () => {
    const anterior = inscricao(RESPONDIDA);
    cenario.servico.inscricao = {
      ...anterior,
      escolhasDeCurso: { ...anterior.escolhasDeCurso, indicaCursoDaListaDeEspera: true },
    };
    const tela = await cenario.abrir();
    const motivo = () => tela.querySelector('#inscricao-motivo-envio');
    expect(motivo()?.textContent).toContain('lista de espera');
    expect(motivo()?.classList).toContain('inscricao-motivo--orientacao');
    expect(tela.querySelector('#lista-erro')).toBeNull();
    expect(tela.querySelector('#inscricao-pendencias-titulo')).toBeNull();
    await cenario.irAoPasso(tela, 'Dados pessoais');
    await cenario.irAoUltimoPasso(tela);
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
    expect(tela.querySelector('#inscricao-motivo-envio button')?.textContent).toContain(
      'Escolher o curso',
    );
    expect(cenario.servico.enviados).toHaveLength(0);
    expect(tela.querySelector('#lista-erro')?.textContent).toContain(
      'Falta responder à pergunta da lista de espera.',
    );
    expect(document.activeElement).toBe(tela.querySelector('[name="lista-de-espera"]'));
    expect(motivo()?.classList).not.toContain('inscricao-motivo--orientacao');
  });

  it('ao enviar sem resposta da lista de espera, foca a pergunta e não envia', async () => {
    cenario.servico.formularios = DOIS_FORMULARIOS;
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA_NOS_DOIS,
      indicaCursoDaListaDeEspera: true,
    });
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botaoDeEnvio(tela));
    expect(cenario.servico.enviados).toHaveLength(0);
    expect(tela.querySelector('#lista-erro')?.textContent).toContain('Falta responder');
    expect(document.activeElement).toBe(tela.querySelector('[name="lista-de-espera"]'));
  });

  it('envia normalmente depois de responder à pergunta', async () => {
    const anterior = inscricao(RESPONDIDA);
    cenario.servico.inscricao = {
      ...anterior,
      escolhasDeCurso: { ...anterior.escolhasDeCurso, indicaCursoDaListaDeEspera: true },
    };
    const tela = await cenario.abrir();
    const opcao = tela.querySelector<HTMLInputElement>('[name="lista-de-espera"]');
    opcao?.click();
    cenario.fixture.detectChanges();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(cenario.servico.enviados).toHaveLength(1);
    expect(cenario.servico.enviados[0].ofertaCursoListaDeEsperaId).toBe(MEDICINA.id);
  });
});
