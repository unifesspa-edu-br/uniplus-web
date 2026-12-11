import { DOIS_FORMULARIOS, RESPONDIDA_NOS_DOIS } from './formularios-da-inscricao.testing';
import { escolherCurso } from './campo-de-curso.page.testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HttpHeaders } from '@angular/common/http';
import { type ProblemValidationError, apiFailure } from '@uniplus/shared-core/http';
import { passarOTempo } from '@uniplus/shared-testing';
import {
  MEDICINA,
  DIREITO,
  problema,
  inscricao,
  RESPONDIDA,
  botao,
  botaoDeEnvio,
  passos,
  CenarioDaInscricao,
} from './inscricao-do-candidato.page.testing';
import {
  DAS_DUAS_OPCOES_E_SEM_CAMPO,
  DA_PRIMEIRA,
  DA_SEGUNDA,
  SEM_CAMPO,
  mensagensDe,
  textoDe,
} from './inscricao-do-candidato.page.curso.testing';

describe('InscricaoDoCandidatoPage', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });

  afterEach(() => {
    cenario.encerrar();
  });

  it('sem curso escolhido o passo Curso não avança e mostra a recusa no campo', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    const tela = await cenario.abrir();

    await cenario.clicar(botao(tela, 'Avançar para'));

    expect(passos(tela)[0].getAttribute('aria-current')).toBe('step');
    expect(tela.querySelector('#inscricao-oferta-erro')).not.toBeNull();

    await escolherCurso(cenario.fixture, tela, DIREITO.id);
    await cenario.clicar(botao(tela, 'Avançar para'));
    expect(passos(tela)[1].getAttribute('aria-current')).toBe('step');
  });

  it('o seletor de curso só aparece quando o processo oferece mais de um', async () => {
    let tela = await cenario.abrir();
    expect(tela.querySelector('#inscricao-oferta input')).toBeNull();
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].ofertaCursoId).toBe(MEDICINA.id);

    cenario.servico.ofertas = [MEDICINA, DIREITO];
    tela = await cenario.abrir();
    expect(tela.querySelector('#inscricao-oferta input')).not.toBeNull();
  });

  it('o seletor da 1ª opção declara que o curso é obrigatório', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    const tela = await cenario.abrir();

    expect(tela.querySelector('#inscricao-oferta input')?.getAttribute('aria-required')).toBe(
      'true',
    );
  });

  /** O texto do elemento com quebras de linha e espaços repetidos juntados num espaço só. */
  const normalizado = (tela: HTMLElement, seletor: string): string =>
    textoDe(tela, seletor)
      .split('\n')
      .join(' ')
      .split(' ')
      .filter((parte) => parte !== '')
      .join(' ');

  const recusaCom = (...errors: ProblemValidationError[]) =>
    apiFailure(
      {
        type: 'about:blank',
        title: 'Recusada',
        status: 422,
        code: errors[0].code,
        traceId: '',
        errors,
      },
      422,
      new HttpHeaders(),
    );
  const recusaDaOferta = (codigo: string, mensagem: string) =>
    recusaCom({ field: 'ofertaCursoId', code: codigo, message: mensagem });

  /** Escolhe Direito, avança aos dados pessoais e envia; a API recusa a oferta. */
  async function enviarComOfertaRecusada(): Promise<HTMLElement> {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.recusaDoEnvio = recusaDaOferta(
      'uniplus.selecao.inscricao.oferta_fora_do_processo',
      'Este curso não é oferecido neste processo.',
    );
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    await escolherCurso(cenario.fixture, tela, DIREITO.id);
    await cenario.irAoPasso(tela, 'Dados pessoais');
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    return tela;
  }

  it('a recusa da oferta pela API marca o passo Curso, mostra a mensagem no campo e leva o foco até ele', async () => {
    const tela = await enviarComOfertaRecusada();

    const select = tela.querySelector('#inscricao-oferta input') as HTMLInputElement;
    expect(normalizado(tela, '#inscricao-oferta-erro')).toBe(
      'Este curso não é oferecido neste processo.',
    );
    expect(select.getAttribute('aria-describedby')?.split(' ')).toContain('inscricao-oferta-erro');
    expect(document.activeElement).toBe(select);
    expect(passos(tela)[0].textContent).toContain('(com resposta recusada)');
  });

  it('com o passo Curso, as recusas da 1ª opção saem todas no campo e as demais na mensagem geral', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.recusaDoEnvio = recusaCom(...DAS_DUAS_OPCOES_E_SEM_CAMPO);
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    await escolherCurso(cenario.fixture, tela, DIREITO.id);
    await cenario.irAoPasso(tela, 'Dados pessoais');

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    expect(normalizado(tela, '#inscricao-oferta-erro')).toBe(mensagensDe(...DA_PRIMEIRA));
    expect(normalizado(tela, 'ui-alert .alert__msg')).toBe(mensagensDe(...DA_SEGUNDA, SEM_CAMPO));
  });

  it('sem o passo Curso, as recusas das duas opções e a sem campo saem todas na mensagem geral', async () => {
    cenario.servico.recusaDoEnvio = recusaCom(...DAS_DUAS_OPCOES_E_SEM_CAMPO);
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    expect(normalizado(tela, 'ui-alert .alert__msg')).toBe(
      mensagensDe(...DA_PRIMEIRA, ...DA_SEGUNDA, SEM_CAMPO),
    );
  });

  it('avançar sem escolher o curso aponta o passo Curso', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    await cenario.irAoPasso(tela, 'Dados pessoais');

    await cenario.irAoUltimoPasso(tela);

    expect(cenario.servico.enviados).toHaveLength(0);
    expect(tela.querySelector('#inscricao-oferta-erro')?.textContent).toContain(
      'Escolha a oferta de curso para enviar a inscrição.',
    );
    expect(passos(tela)[0].textContent).toContain('(com resposta recusada)');
    expect(passos(tela)[0].getAttribute('aria-current')).toBe('step');
  });

  it.each([
    { ofertaCursoId: null, respostas: RESPONDIDA_NOS_DOIS.respostas },
    { ofertaCursoId: 'oferta-que-saiu', respostas: RESPONDIDA_NOS_DOIS.respostas },
    { ofertaCursoId: null, respostas: { INSTITUICAO_DE_ORIGEM: 'Escola de teste' } },
  ])(
    'ao enviar com curso inválido $ofertaCursoId foca o seletor e não envia',
    async ({ ofertaCursoId, respostas }) => {
      cenario.servico.formularios = DOIS_FORMULARIOS;
      cenario.servico.ofertas = [MEDICINA, DIREITO];
      cenario.servico.inscricao = inscricao({ ...RESPONDIDA_NOS_DOIS, ofertaCursoId, respostas });
      const tela = await cenario.abrir();
      await cenario.irAoUltimoPasso(tela);
      await cenario.clicar(botaoDeEnvio(tela));
      expect(cenario.servico.enviados).toHaveLength(0);
      expect(tela.querySelector('#inscricao-oferta-erro')?.textContent).toBeTruthy();
      expect(document.activeElement).toBe(tela.querySelector('#inscricao-oferta input'));
    },
  );

  it('a recusa do curso junto de outro campo mantém o candidato no passo Curso, com o foco no seletor', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.recusaDoEnvio = apiFailure(
      {
        type: 'about:blank',
        title: 'Recusada',
        status: 422,
        code: 'uniplus.selecao.inscricao.oferta_fora_do_processo',
        traceId: '',
        errors: [
          {
            field: 'NOME',
            code: 'uniplus.selecao.inscricao.resposta_invalida',
            message: 'A resposta não atende a uma regra do campo.',
          },
          {
            field: 'ofertaCursoId',
            code: 'uniplus.selecao.inscricao.oferta_fora_do_processo',
            message: 'Este curso não é oferecido neste processo.',
          },
        ],
      },
      422,
      new HttpHeaders(),
    );
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    await escolherCurso(cenario.fixture, tela, DIREITO.id);
    await cenario.irAoPasso(tela, 'Dados pessoais');

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    const select = tela.querySelector('#inscricao-oferta input') as HTMLInputElement;
    expect(select).not.toBeNull();
    expect(tela.querySelector('#inscricao-oferta-erro')).not.toBeNull();
    expect(document.activeElement).toBe(select);
    expect(passos(tela)[0].getAttribute('aria-current')).toBe('step');
    expect(passos(tela)[1].textContent).toContain('(com resposta recusada)');
  });

  it('o curso que saiu das ofertas bloqueia o avanço no passo Curso', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, ofertaCursoId: 'oferta-que-saiu' });
    const tela = await cenario.abrir();
    await cenario.irAoPasso(tela, 'Dados pessoais');

    await cenario.irAoUltimoPasso(tela);

    expect(cenario.servico.enviados).toHaveLength(0);
    expect(tela.querySelector('#inscricao-oferta-erro')).not.toBeNull();
  });

  it('o rascunho salvo não leva o curso gravado que saiu das ofertas do processo', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.inscricao = inscricao({ ofertaCursoId: 'oferta-que-saiu' });
    const tela = await cenario.abrir();

    await cenario.clicar(botao(tela, 'Salvar rascunho'));

    expect(cenario.servico.salvos[0].ofertaCursoId).toBeNull();
  });

  it('sem curso o motivo contém a lista com o botão de escolha', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();

    const botaoDoMotivo = tela.querySelector('#inscricao-motivo-envio ul button');
    expect(botaoDoMotivo?.textContent).toContain('Escolher o curso');
  });

  it('sem curso o envio fica disponível e o link do motivo leva o foco ao seletor do curso', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.formularios = DOIS_FORMULARIOS;
    cenario.servico.inscricao = inscricao(RESPONDIDA_NOS_DOIS);
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    expect(botaoDeEnvio(tela).getAttribute('aria-disabled')).not.toBe('true');
    expect(tela.querySelector('#inscricao-motivo-envio')?.textContent).toContain(
      'Escolha o curso.',
    );

    await cenario.clicar(botao(tela, 'Escolher o curso'));
    await passarOTempo(0);

    expect(cenario.servico.enviados).toHaveLength(0);
    expect(passos(tela)[0].getAttribute('aria-current')).toBe('step');
    expect(document.activeElement).toBe(tela.querySelector('#inscricao-oferta input'));
  });

  it('sem curso e com campo a corrigir o avanço leva ao seletor do curso', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, respostas: {} });
    const tela = await cenario.abrir();
    await cenario.clicar(passos(tela)[1]);

    await cenario.irAoUltimoPasso(tela);
    await passarOTempo(0);

    expect(cenario.servico.enviados).toHaveLength(0);
    expect(document.activeElement).toBe(tela.querySelector('#inscricao-oferta input'));
  });

  it('o curso é o primeiro passo quando há mais de uma oferta e não há seletor fora do indicador', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    const tela = await cenario.abrir();

    expect(tela.querySelector('nav[aria-label="Passos da inscrição"]')).not.toBeNull();
    expect(passos(tela)[0].textContent).toContain('Curso');
    expect(passos(tela)[1].textContent).toContain('Dados pessoais');
    expect(passos(tela)[0].getAttribute('aria-current')).toBe('step');
    expect(
      tela.querySelector('insc-formulario-do-candidato #inscricao-oferta input'),
    ).not.toBeNull();
    expect(tela.querySelector('ui-page-header ~ #inscricao-oferta input')).toBeNull();
  });

  it('com uma oferta só, o curso gravado que saiu do processo cede lugar à oferta que resta', async () => {
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, ofertaCursoId: 'oferta-que-saiu' });
    const tela = await cenario.abrir();

    expect(tela.querySelector('.inscricao-curso')?.textContent).toContain(MEDICINA.nome);
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    expect(cenario.servico.enviados[0].ofertaCursoId).toBe(MEDICINA.id);
  });

  it('com uma oferta só não há passo Curso e o cabeçalho informa o curso', async () => {
    const tela = await cenario.abrir();

    expect(tela.querySelector('nav[aria-label="Seções do formulário"]')).not.toBeNull();
    expect(passos(tela)[0].textContent).toContain('Dados pessoais');
    expect(passos(tela).some((b) => b.textContent?.includes('Curso'))).toBe(false);
    expect(tela.querySelector('.inscricao-curso')?.textContent).toContain(MEDICINA.nome);
  });

  it('a revisão mostra o curso escolhido e volta ao passo Curso', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, ofertaCursoId: DIREITO.id });
    const tela = await cenario.abrir();
    await cenario.clicar(passos(tela)[passos(tela).length - 1]);

    const revisao = tela.querySelector('.formulario-candidato__resumo') as HTMLElement;
    expect(revisao.textContent).toContain(DIREITO.nome);
    await cenario.clicar(revisao.querySelector('button') as HTMLElement);

    expect(passos(tela)[0].getAttribute('aria-current')).toBe('step');
    expect(document.activeElement?.textContent).toContain('Curso');
  });

  it('a releitura depois de uma falha sem resposta mantém o curso escolhido', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.recusaDoEnvio = problema(0, 'uniplus.client.network_error');
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    await escolherCurso(cenario.fixture, tela, DIREITO.id);

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    cenario.servico.recusaDoEnvio = null;
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    expect(cenario.servico.enviados.map((r) => r.ofertaCursoId)).toEqual([DIREITO.id, DIREITO.id]);
  });
});
