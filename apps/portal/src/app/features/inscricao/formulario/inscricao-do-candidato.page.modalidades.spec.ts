import { escolherCurso } from './campo-de-curso.page.testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { passarOTempo } from '@uniplus/shared-testing';
import { AvaliacaoDaInscricaoEstado, ESPERA_DA_CONSULTA_MS } from './avaliacao-da-inscricao.estado';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import {
  MEDICINA,
  DIREITO,
  ok,
  problema,
  concorrendoEm,
  COM_MODALIDADES,
  inscricao,
  RESPONDIDA,
  botao,
  campoDe,
  CenarioDaInscricao,
} from './inscricao-do-candidato.page.testing';

describe('InscricaoDoCandidatoPage', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });

  afterEach(() => {
    cenario.encerrar();
  });

  const irAsModalidades = async (tela: HTMLElement): Promise<void> =>
    cenario.clicar(
      [
        ...tela.querySelectorAll<HTMLButtonElement>(
          'nav:is([aria-label="Passos da inscrição"], [aria-label="Seções do formulário"]) button',
        ),
      ].find((b) => b.textContent?.includes('Modalidades de concorrência')) as HTMLButtonElement,
    );

  it('mostra as modalidades que vieram com a inscrição, sem consultar a API ao abrir', async () => {
    cenario.servico.formularios = [COM_MODALIDADES];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      avaliacao: concorrendoEm('Ampla concorrência'),
    });
    const tela = await cenario.abrir();
    await irAsModalidades(tela);

    expect(tela.querySelector('insc-modalidades-da-inscricao')?.textContent).toContain(
      'Ampla concorrência',
    );
    expect(cenario.servico.avaliacoes).toHaveLength(0);
  });

  it('responder o que decide as modalidades consulta a avaliação com as respostas da tela', async () => {
    cenario.servico.formularios = [COM_MODALIDADES];
    const tela = await cenario.abrir();

    const nome = campoDe(tela, 'NOME');
    nome.value = 'Ariel Drumond';
    nome.dispatchEvent(new Event('input'));
    cenario.fixture.detectChanges();
    await passarOTempo(ESPERA_DA_CONSULTA_MS);

    expect(cenario.servico.avaliacoes.map((a) => a.respostas?.['NOME'])).toEqual(['Ariel Drumond']);
  });

  it('a consulta de avaliação espera o intervalo inteiro depois da última resposta, nem um milissegundo menos', async () => {
    cenario.servico.formularios = [COM_MODALIDADES];
    const tela = await cenario.abrir();

    const nome = campoDe(tela, 'NOME');
    nome.value = 'Ariel Drumond';
    nome.dispatchEvent(new Event('input'));
    cenario.fixture.detectChanges();
    await passarOTempo(ESPERA_DA_CONSULTA_MS - 1);
    expect(cenario.servico.avaliacoes).toHaveLength(0);

    await passarOTempo(1);
    expect(cenario.servico.avaliacoes).toHaveLength(1);
  });

  it('a consulta de avaliação leva a oferta escolhida na tela', async () => {
    cenario.servico.formularios = [COM_MODALIDADES];
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.inscricao = inscricao({ ofertaCursoId: DIREITO.id });
    const tela = await cenario.abrir();
    const digitar = async (nome: string): Promise<void> => {
      const campo = campoDe(tela, 'NOME');
      campo.value = nome;
      campo.dispatchEvent(new Event('input'));
      cenario.fixture.detectChanges();
      await passarOTempo(ESPERA_DA_CONSULTA_MS);
    };

    await cenario.irAoPasso(tela, 'Dados pessoais');
    await digitar('Ariel Drumond');
    await cenario.irAoPasso(tela, 'Curso');
    await escolherCurso(cenario.fixture, tela, MEDICINA.id);
    await passarOTempo(ESPERA_DA_CONSULTA_MS);

    expect(cenario.servico.avaliacoes.map((a) => a.ofertaCursoId)).toEqual([
      DIREITO.id,
      MEDICINA.id,
    ]);
  });

  it('trocar a oferta no seletor consulta a avaliação de novo com a oferta nova e as respostas gravadas', async () => {
    cenario.servico.formularios = [COM_MODALIDADES];
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.inscricao = inscricao({
      ofertaCursoId: MEDICINA.id,
      respostas: { NOME: 'Ariel Drumond' },
    });
    const tela = await cenario.abrir();

    await escolherCurso(cenario.fixture, tela, DIREITO.id);
    await passarOTempo(ESPERA_DA_CONSULTA_MS);

    expect(cenario.servico.avaliacoes).toHaveLength(1);
    expect(cenario.servico.avaliacoes[0].ofertaCursoId).toBe(DIREITO.id);
    expect(cenario.servico.avaliacoes[0].respostas?.['NOME']).toBe('Ariel Drumond');
  });

  it('a avaliação que volta do rascunho salvo passa a ser a mostrada', async () => {
    cenario.servico.formularios = [COM_MODALIDADES];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      avaliacao: concorrendoEm('Ampla concorrência'),
    });
    const tela = await cenario.abrir();
    cenario.servico.inscricao = inscricao({
      avaliacao: concorrendoEm('Ampla concorrência', 'Cotas'),
    });

    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    await irAsModalidades(tela);

    expect(tela.querySelector('insc-modalidades-da-inscricao')?.textContent).toContain('Cotas');
  });

  it('a releitura sem gravação, depois da falha sem resposta, mantém a avaliação das respostas da tela', async () => {
    cenario.servico.formularios = [COM_MODALIDADES];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      avaliacao: concorrendoEm('Ampla concorrência'),
    });
    cenario.servico.avaliar = () => ok(concorrendoEm('Cotas da tela'));
    const tela = await cenario.abrir();
    const nome = campoDe(tela, 'NOME');
    nome.value = 'Ariel Drumond';
    nome.dispatchEvent(new Event('input'));
    cenario.fixture.detectChanges();
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    cenario.servico.salvar = () => of(problema(503, 'uniplus.teste'));
    cenario.servico.inscricao = inscricao({ avaliacao: concorrendoEm('Gravada antiga') });

    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    await irAsModalidades(tela);

    const modalidades = tela.querySelector('insc-modalidades-da-inscricao')?.textContent;
    expect(modalidades).toContain('Cotas da tela');
    expect(modalidades).not.toContain('Gravada antiga');
    expect(tela.textContent).toContain('Não conseguimos confirmar a gravação');
  });

  it('preserva as respostas e a avaliação da tela após espera esgotada com a mesma versão', async () => {
    cenario.servico.formularios = [COM_MODALIDADES];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      avaliacao: concorrendoEm('Gravada antiga'),
    });
    cenario.servico.avaliar = () => ok(concorrendoEm('Cotas da tela'));
    const tela = await cenario.abrir();
    const nome = campoDe(tela, 'NOME');
    nome.value = 'Ariel Drumond';
    nome.dispatchEvent(new Event('input'));
    cenario.fixture.detectChanges();
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    const adotar = vi.spyOn(
      cenario.fixture.debugElement.injector.get(LeituraDaInscricao),
      'adotar',
    );
    const aplicar = vi.spyOn(
      cenario.fixture.debugElement.injector.get(AvaliacaoDaInscricaoEstado),
      'aplicarDaGravacao',
    );
    cenario.servico.recusaDoEnvio = problema(503, 'uniplus.concorrencia.espera_esgotada');

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    expect(cenario.servico.enviados).toHaveLength(1);
    expect(adotar).not.toHaveBeenCalled();
    expect(aplicar).not.toHaveBeenCalled();
    expect(nome.value).toBe('Ariel Drumond');
    await irAsModalidades(tela);
    expect(tela.querySelector('insc-modalidades-da-inscricao')?.textContent).toContain(
      'Cotas da tela',
    );
    expect(tela.querySelector('insc-modalidades-da-inscricao')?.textContent).not.toContain(
      'Gravada antiga',
    );
  });

  it('adota a inscrição e a avaliação de outra versão após espera esgotada', async () => {
    cenario.servico.formularios = [COM_MODALIDADES];
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, avaliacao: concorrendoEm('Anterior') });
    const tela = await cenario.abrir();
    const leitura = cenario.fixture.debugElement.injector.get(LeituraDaInscricao);
    const adotar = vi.spyOn(leitura, 'adotar');
    const aplicar = vi.spyOn(
      cenario.fixture.debugElement.injector.get(AvaliacaoDaInscricaoEstado),
      'aplicarDaGravacao',
    );
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      eTag: '"nova"',
      avaliacao: concorrendoEm('Versão nova'),
    });
    cenario.servico.recusaDoEnvio = problema(503, 'uniplus.concorrencia.espera_esgotada');

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    expect(cenario.servico.enviados).toHaveLength(1);
    expect(adotar).toHaveBeenCalledOnce();
    expect(aplicar).toHaveBeenCalledOnce();
    expect(leitura.inscricao()?.eTag).toBe('"nova"');
    await irAsModalidades(tela);
    expect(tela.querySelector('insc-modalidades-da-inscricao')?.textContent).toContain(
      'Versão nova',
    );
  });
});
