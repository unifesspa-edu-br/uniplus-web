import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ESCRITA_DO_CALENDARIO, criado, problema } from './calendario-dias-uteis.testing';
import {
  montarNovo,
  preencherCobertura,
  type PaginaNova,
} from './calendario-dias-uteis-novo.testing';

const DUPLICADA = 'uniplus.configuracao.calendario_dias_uteis.data_duplicada_no_calendario';
const PROCESSANDO = 'uniplus.idempotency.processing_conflict';
const CIDADE_INCOERENTE = 'uniplus.cidade_referencia.uf_incoerente';
const CODIGOS = 'uniplus.configuracao.calendario_dias_uteis';
const DESCRICAO_TAMANHO = `${CODIGOS}.descricao_tamanho`;
const VERSAO_TAMANHO = `${CODIGOS}.versao_do_calendario_tamanho`;
const DATA_AUSENTE = `${CODIGOS}.data_ausente`;
const SEM_DIA_NAO_UTIL = `${CODIGOS}.sem_dia_nao_util`;
const UF_EM_EXCESSO = `${CODIGOS}.uf_apenas_para_estadual`;

const CAUSA_GERAL = { code: DUPLICADA, message: 'Data já cadastrada.' };
/** Um dia que o comando não tem, a versão e a mesma causa geral duas vezes. */
const CAUSAS_DO_CONFLITO = [
  { field: 'diasNaoUteis[5].data', code: DUPLICADA, message: 'Dia repetido.' },
  { field: 'versaoDoCalendario', code: VERSAO_TAMANHO, message: 'Versão recusada.' },
  CAUSA_GERAL,
  CAUSA_GERAL,
];

/** Como a API recusa campos: a primeira violação dá o código da raiz, e cada uma vai em `errors[]`. */
const recusaDeCampo = (field: string, code: string, message: string) =>
  problema(422, { code, traceId: 'a1b2', errors: [{ field, code, message }] });

describe('CalendarioDiasUteisNovoPage — recusas do servidor', () => {
  let p: PaginaNova;

  beforeEach(async () => {
    ligarRelogioControlado();
    p = await montarNovo();
    await preencherCobertura(p, '2026-01-01', '2026-12-31');
    p.escrever(p.versao(), '2026.1');
  });
  afterEach(() => {
    vi.useRealTimers();
    p.http.verify();
  });

  const chaveDe = (requisicao: { request: { headers: { get(n: string): string | null } } }) =>
    requisicao.request.headers.get('Idempotency-Key');
  const diaNacional = async (data = '2026-09-07'): Promise<number> => {
    const indice = await p.adicionarDia();
    await p.preencherDia(indice, 'NACIONAL', data);
    return indice;
  };
  const reenviar = async () => {
    p.salvar().click();
    await p.propagar();
    return p.http.expectOne(ESCRITA_DO_CALENDARIO);
  };

  const enviarDescricaoRecusada = async () => {
    await diaNacional();
    const post = await p.enviar();
    post.flush(
      ...recusaDeCampo('diasNaoUteis[0].descricao', DESCRICAO_TAMANHO, 'Descrição fora do padrão.'),
    );
    await p.propagar();
    await p.propagar();
    return post;
  };
  const conferirDescricao = () => {
    const descricao = p.dia(0, 'descricao');
    expect(descricao.getAttribute('aria-invalid')).toBe('true');
    expect(p.fixture.nativeElement.textContent).toContain('Descrição fora do padrão.');
    expect(document.activeElement).toBe(descricao);
    expect(p.erros).not.toHaveBeenCalled();
    expect(p.elemento('[role="status"]').textContent).toContain('Revise os campos indicados.');
  };
  const diasMunicipais = async () => {
    for (const data of ['2026-04-05', '2026-06-12']) {
      const indice = await p.adicionarDia();
      await p.preencherDia(indice, 'MUNICIPAL', data);
      await p.municipioDoDia(indice);
    }
  };
  const recusaDaCidade = problema(422, {
    code: CIDADE_INCOERENTE,
    title: 'UF incoerente',
    errors: [
      {
        field: 'diasNaoUteis[1].municipioIbge',
        code: CIDADE_INCOERENTE,
        message: "O prefixo do código IBGE ('15') corresponde à UF 'PA'.",
      },
    ],
  });
  const duplicadaSemCampo = problema(422, { code: DUPLICADA, title: 'Data duplicada' });

  describe('recusa apontada em campo', () => {
    it('marca o campo recusado, leva o foco a ele e renova a chave, sem toast', async () => {
      const post = await enviarDescricaoRecusada();
      const chave = chaveDe(post);
      conferirDescricao();
      const repeticao = await reenviar();
      expect(chaveDe(repeticao)).not.toBe(chave);
      repeticao.flush(...criado());
      await passarOTempo(0);
    });

    it('a recusa da versão do dataset aparece no campo da versão', async () => {
      await diaNacional();
      const post = await p.enviar();

      post.flush(...recusaDeCampo('versaoDoCalendario', VERSAO_TAMANHO, 'Versão fora do padrão.'));
      await p.propagar();
      await p.propagar();

      expect(p.versao().getAttribute('aria-invalid')).toBe('true');
      expect(p.fixture.nativeElement.textContent).toContain('Versão fora do padrão.');
      expect(document.activeElement).toBe(p.versao());
    });

    it('a recusa do dia certo cai na linha indicada pela posição', async () => {
      await diaNacional('2026-09-07');
      await diaNacional('2026-10-12');
      const post = await p.enviar();

      post.flush(...recusaDeCampo('diasNaoUteis[1].data', DATA_AUSENTE, 'Data inválida.'));
      await p.propagar();
      await p.propagar();

      expect(p.dia(0, 'data').getAttribute('aria-invalid')).toBeNull();
      expect(p.dia(1, 'data').getAttribute('aria-invalid')).toBe('true');
      expect(document.activeElement).toBe(p.dia(1, 'data'));
    });

    it('mostra na data a duplicidade apontada pela API na linha', async () => {
      await diaNacional('2026-09-07');
      await diaNacional('2026-09-08');
      (await p.enviar()).flush(
        ...recusaDeCampo('diasNaoUteis[1]', DUPLICADA, 'Data duplicada no calendário.'),
      );
      await p.propagar();
      await p.propagar();
      expect(p.dia(1, 'data').getAttribute('aria-invalid')).toBe('true');
      expect(p.fixture.nativeElement.textContent).toContain('Data duplicada no calendário.');
      expect(document.activeElement).toBe(p.dia(1, 'data'));
    });

    it.each(['abrangencia', 'codigoMunicipio', 'uf'] as const)(
      'retira a duplicidade da data ao mudar %s na mesma linha',
      async (campo) => {
        await diaNacional();
        (await p.enviar()).flush(
          ...recusaDeCampo('diasNaoUteis[0]', DUPLICADA, 'Data duplicada no calendário.'),
        );
        await p.propagar();
        const dia = p.edicao.form.controls.diasNaoUteis.at(0);
        expect(dia.controls.data.hasError('backend')).toBe(true);

        if (campo === 'abrangencia') dia.controls.abrangencia.setValue(null);
        if (campo === 'codigoMunicipio') dia.controls.codigoMunicipio.setValue('1504208');
        if (campo === 'uf') dia.controls.uf.setValue('SP');

        expect(dia.controls.data.hasError('backend')).toBe(false);
      },
    );

    it('uma recusa sem campo na tela vai ao alerta', async () => {
      await diaNacional();
      const post = await p.enviar();

      post.flush(...recusaDeCampo('diasNaoUteis', SEM_DIA_NAO_UTIL, 'Ao menos um dia.'));
      await p.propagar();

      expect(p.elemento('ui-alert').textContent).toContain('Ao menos um dia.');
      expect(p.elemento('ui-alert').textContent).not.toContain('Falha');
    });

    it('a causa da UF de um dia nacional, campo fora da tela, vai ao alerta', async () => {
      await diaNacional();
      const post = await p.enviar();

      post.flush(...recusaDeCampo('diasNaoUteis[0].uf', UF_EM_EXCESSO, 'UF não se aplica.'));
      await p.propagar();

      expect(p.elemento('ui-alert').textContent).toContain('UF não se aplica.');
    });

    it('compõe as causas de município e UF indevidos na criação, sem o título', async () => {
      await diaNacional();
      (await p.enviar()).flush(
        ...problema(422, {
          code: `${CODIGOS}.snapshot_municipal_apenas_para_municipal`,
          title: 'Referência indevida',
          errors: [
            {
              field: 'diasNaoUteis[0]',
              code: `${CODIGOS}.snapshot_municipal_apenas_para_municipal`,
              message: 'Município só se aplica à abrangência municipal.',
            },
            {
              field: 'diasNaoUteis[0].uf',
              code: UF_EM_EXCESSO,
              message: 'UF só se aplica à abrangência estadual.',
            },
          ],
        }),
      );
      await p.propagar();

      const alerta = p.elemento('ui-alert').textContent ?? '';
      expect(alerta).toContain('Município só se aplica à abrangência municipal.');
      expect(alerta).toContain('UF só se aplica à abrangência estadual.');
      expect(alerta).not.toContain('Referência indevida');
    });

    it('o alerta da recusa sai quando a pessoa edita o formulário', async () => {
      await diaNacional();
      (await p.enviar()).flush(
        ...recusaDeCampo('diasNaoUteis', SEM_DIA_NAO_UTIL, 'Ao menos um dia.'),
      );
      await p.propagar();
      expect(p.elemento('ui-alert').textContent).toContain('Ao menos um dia.');

      p.escrever(p.versao(), '2026.2');
      await p.propagar();

      expect(p.fixture.nativeElement.querySelector('ui-alert')).toBeNull();
    });

    it('409 com dia inexistente, versão e geral repetida: versão no campo, o resto uma vez', async () => {
      await diaNacional();
      const errors = CAUSAS_DO_CONFLITO;
      (await p.enviar()).flush(...problema(409, { code: DUPLICADA, traceId: 'a1b2', errors }));
      await p.propagar();

      const alerta = p.elemento('ui-alert').textContent ?? '';
      expect(p.versao().getAttribute('aria-invalid')).toBe('true');
      expect(alerta).toContain('Dia repetido. Data já cadastrada.');
      expect(alerta.split('Data já cadastrada.')).toHaveLength(2);
      expect(alerta).not.toContain('Versão recusada.');
      expect(alerta).not.toContain('Falha');
    });
  });

  describe('chave de idempotência', () => {
    it('o 409 de execução em curso mantém a chave e mostra a mensagem no alerta', async () => {
      await diaNacional();
      const post = await p.enviar();
      const chave = chaveDe(post);

      post.flush(...problema(409, { code: PROCESSANDO, title: 'Escrita em processamento' }));
      await p.propagar();

      expect(p.elemento('ui-alert').textContent).toContain('Escrita em processamento');
      expect(p.erros).not.toHaveBeenCalled();
      const repeticao = await reenviar();
      expect(chaveDe(repeticao)).toBe(chave);
      repeticao.flush(...criado());
      await passarOTempo(0);
    });

    it.each([
      [422, 'uniplus.idempotency.body_mismatch'],
      [404, 'uniplus.configuracao.calendario_dias_uteis.nao_encontrado'],
    ])('a recusa %s %s renova a chave e vai ao alerta, sem toast', async (status, code) => {
      await diaNacional();
      const post = await p.enviar();
      const chave = chaveDe(post);

      post.flush(...problema(status, { code, title: 'Recusado pelo servidor' }));
      await p.propagar();

      expect(p.elemento('ui-alert').textContent).toContain('Recusado pelo servidor');
      expect(p.erros).not.toHaveBeenCalled();
      const repeticao = await reenviar();
      expect(chaveDe(repeticao)).not.toBe(chave);
      repeticao.flush(...criado());
      await passarOTempo(0);
    });

    it('a falha do servidor mantém a chave, mostra o alerta e avisa por toast', async () => {
      await diaNacional();
      const post = await p.enviar();
      const chave = chaveDe(post);

      post.flush(...problema(503, { code: 'uniplus.internal.unexpected', title: 'Indisponível' }));
      await p.propagar();

      expect(p.elemento('ui-alert').textContent).toContain('Indisponível');
      expect(p.erros).toHaveBeenCalledTimes(1);
      const repeticao = await reenviar();
      expect(chaveDe(repeticao)).toBe(chave);
      repeticao.flush(...criado());
      await passarOTempo(0);
    });
  });

  describe('recusa que não se repete', () => {
    it('a recusa de um campo some da tela quando o reenvio falha por outro motivo', async () => {
      await diaNacional();
      (await p.enviar()).flush(
        ...recusaDeCampo('diasNaoUteis[0].descricao', DESCRICAO_TAMANHO, 'Descrição recusada.'),
      );
      await p.propagar();
      await p.propagar();
      expect(p.dia(0, 'descricao').getAttribute('aria-invalid')).toBe('true');
      (await reenviar()).flush(
        ...problema(503, { code: 'uniplus.internal.unexpected', title: 'Indisponível' }),
      );
      await p.propagar();
      expect(p.dia(0, 'descricao').getAttribute('aria-invalid')).not.toBe('true');
      expect(p.fixture.nativeElement.textContent).not.toContain('Descrição recusada.');
    });
  });

  describe('recusa da referência de cidade', () => {
    it('cai no campo Município da linha que o servidor aponta, não na outra municipal', async () => {
      await diasMunicipais();
      (await p.enviar()).flush(...recusaDaCidade);
      await p.propagar();
      await p.propagar();

      expect(p.dia(0, 'codigo-municipio').getAttribute('aria-invalid')).toBeNull();
      expect(p.dia(1, 'codigo-municipio').getAttribute('aria-invalid')).toBe('true');
      expect(p.fixture.nativeElement.textContent).toContain("O prefixo do código IBGE ('15')");
      expect(document.activeElement).toBe(p.dia(1, 'codigo-municipio'));
    });
  });

  describe('recusas sem campo próprio', () => {
    it('a data duplicada no servidor vai ao alerta, sem toast', async () => {
      await diaNacional('2026-09-07');
      await diaNacional('2026-09-08');
      const post = await p.enviar();

      post.flush(...duplicadaSemCampo);
      await p.propagar();

      expect(p.elemento('ui-alert').textContent).toContain('Data duplicada');
      expect(p.erros).not.toHaveBeenCalled();
    });
  });
});
