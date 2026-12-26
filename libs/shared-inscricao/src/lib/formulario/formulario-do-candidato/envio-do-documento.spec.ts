import { beforeEach, describe, expect, it } from 'vitest';

import { ALVO, CONFIRMADO, arquivo, CenarioDoEnvio } from './envio-do-documento.testing';

describe('Envio de arquivo de documento exigido', () => {
  let cenario: CenarioDoEnvio;
  let envio: CenarioDoEnvio['envio'];
  let montar: CenarioDoEnvio['montar'];
  let escolher: CenarioDoEnvio['escolher'];

  beforeEach(() => {
    cenario = new CenarioDoEnvio();
    envio = cenario.envio;
    montar = cenario.montar.bind(cenario);
    escolher = cenario.escolher.bind(cenario);
  });

  it('envia o arquivo escolhido para a exigência e o mostra com o nome que ele tem', async () => {
    const tela = montar();

    const laudo = arquivo('laudo.pdf');
    await escolher(laudo);

    expect(envio.enviar).toHaveBeenCalledWith(ALVO, laudo, expect.any(Function));
    expect(tela.querySelector('.uni-uploader__item-name')?.textContent).toBe(
      'Arquivo 1 (laudo.pdf)',
    );
  });

  it('oferece o botão compacto de anexar, com o documento no nome', () => {
    const tela = montar({ alvo: { ...ALVO, nome: 'RG — Marina Exemplo' } });

    const botao = tela.querySelector(
      '.uni-uploader--botao-em-tela-estreita button.uni-uploader__drop',
    ) as HTMLButtonElement;
    expect(botao.textContent).toContain('Anexar arquivo');
    const [rotulo] = (botao.getAttribute('aria-labelledby') ?? '').split(' ');
    expect(tela.querySelector(`[id="${rotulo}"]`)?.textContent?.trim()).toBe(
      'Enviar RG — Marina Exemplo',
    );
  });

  it('Baixar e Remover dizem de qual arquivo são', async () => {
    const tela = montar();

    await escolher(arquivo('laudo.pdf'));

    const acoes = [...tela.querySelectorAll('.uni-uploader__item-actions button')].map((botao) =>
      botao.getAttribute('aria-label'),
    );
    expect(acoes).toEqual([
      'Baixar Arquivo 1 (laudo.pdf) de Laudo médico',
      'Remover Arquivo 1 (laudo.pdf) — Laudo médico',
    ]);
  });

  it('o arquivo que falhou no envio é chamado pelo nome dele', async () => {
    envio.enviar.mockResolvedValueOnce({ ok: false, mensagem: 'Falhou.', podeTentarDeNovo: true });
    const tela = montar();

    await escolher(arquivo('laudo.pdf'));

    expect(tela.querySelector('.uni-uploader__item-name')?.textContent).toBe(
      'Arquivo em envio (laudo.pdf)',
    );
  });

  it('ao reabrir o formulário, o arquivo sem nome conhecido fica com o nome da API', () => {
    const tela = montar({ arquivos: [CONFIRMADO] });

    expect(tela.querySelector('.uni-uploader__item-name')?.textContent).toBe('Arquivo 1');
  });

  it('arquivo acima do tamanho da exigência: anuncia o erro ligado ao campo e não envia', async () => {
    const tela = montar({ tamanhoMaximoBytes: 1024 * 1024 });

    await escolher(arquivo('laudo.pdf', 2 * 1024 * 1024));

    expect(envio.enviar).not.toHaveBeenCalled();
    const erro = tela.querySelector('[role="alert"]') as HTMLElement;
    expect(erro.textContent).toContain('excede o tamanho máximo de 1MB');
    const campo = tela.querySelector('input[type="file"]') as HTMLInputElement;
    expect(campo.getAttribute('aria-describedby')).toContain(erro.id);
    expect(campo.getAttribute('aria-invalid')).toBe('true');
  });

  it('formato fora da lista da exigência: recusa no navegador', async () => {
    const tela = montar();

    await escolher(new File(['x'], 'foto.png', { type: 'image/png' }));

    expect(envio.enviar).not.toHaveBeenCalled();
    expect(tela.querySelector('[role="alert"]')?.textContent).toContain(
      'foto.png: Este arquivo não está em um formato aceito. Envie um arquivo em PDF.',
    );
  });

  it('falha no envio: mostra a recusa e repete o mesmo arquivo na nova tentativa', async () => {
    envio.enviar.mockResolvedValueOnce({
      ok: false,
      mensagem: 'O antivírus está indisponível.',
      podeTentarDeNovo: true,
    });
    const tela = montar();
    const laudo = arquivo('laudo.pdf');

    await escolher(laudo);
    expect(tela.querySelector('[role="alert"]')?.textContent).toContain(
      'O antivírus está indisponível.',
    );

    (
      tela.querySelector('button[aria-label^="Tentar novamente: enviar"]') as HTMLButtonElement
    ).click();
    await cenario.fixture.whenStable();

    expect(envio.enviar).toHaveBeenCalledTimes(2);
    expect(envio.enviar.mock.calls[1][1]).toBe(laudo);
  });

  it('o arquivo enviado antes de trocar de passo reaparece quando a tela volta', async () => {
    montar();
    await escolher(arquivo('laudo.pdf'));
    cenario.fixture.destroy();

    const tela = montar();

    expect(tela.querySelector('.uni-uploader__item-name')?.textContent).toBe(
      'Arquivo 1 (laudo.pdf)',
    );
  });

  it('arquivo retirado enquanto sobe é descartado quando o envio termina', async () => {
    let terminar: (d: Awaited<ReturnType<typeof envio.enviar>>) => void = () => undefined;
    envio.enviar.mockImplementationOnce(() => new Promise((resolve) => (terminar = resolve)));
    const tela = montar();
    await escolher(arquivo('laudo.pdf'));

    (tela.querySelector('button[aria-label^="Remover"]') as HTMLButtonElement).click();
    terminar({ ok: true, arquivo: CONFIRMADO });
    await cenario.fixture.whenStable();

    expect(envio.remover).toHaveBeenCalledWith('arquivo-1');
  });

  it('arquivo retirado enquanto sobe é descartado mesmo se a tela saiu antes do fim', async () => {
    let terminar: (d: Awaited<ReturnType<typeof envio.enviar>>) => void = () => undefined;
    envio.enviar.mockImplementationOnce(() => new Promise((resolve) => (terminar = resolve)));
    const tela = montar();
    await escolher(arquivo('laudo.pdf'));

    (tela.querySelector('button[aria-label^="Remover"]') as HTMLButtonElement).click();
    cenario.fixture.destroy();
    terminar({ ok: true, arquivo: CONFIRMADO });
    await Promise.resolve();
    await Promise.resolve();

    expect(envio.remover).toHaveBeenCalledWith('arquivo-1');
  });

  it('arquivo em verificação mostra a mensagem da API, sem erro e sem oferecer nova tentativa', () => {
    const tela = montar({
      arquivos: [
        {
          ...CONFIRMADO,
          situacao: 'EM_VERIFICACAO',
          mensagem: 'Arquivo em verificação. Isso costuma levar poucos segundos.',
        },
      ],
    });

    expect(tela.querySelector('.uni-uploader__item')?.textContent).toContain(
      'Arquivo em verificação. Isso costuma levar poucos segundos.',
    );
    expect(tela.querySelector('[role="alert"]')).toBeNull();
    expect(tela.querySelector('.uni-uploader__item.is-success')).toBeNull();
  });

  it('arquivo recusado na verificação mostra a mensagem da API como erro, com a opção de remover', () => {
    const tela = montar({
      arquivos: [
        {
          ...CONFIRMADO,
          situacao: 'RECUSADO',
          mensagem: 'Este PDF está protegido por senha. Envie o arquivo sem senha.',
        },
      ],
    });

    expect(tela.querySelector('[role="alert"]')?.textContent).toContain(
      'Este PDF está protegido por senha. Envie o arquivo sem senha.',
    );
    expect(tela.querySelector('button[aria-label^="Remover"]')).not.toBeNull();
    expect(tela.querySelector('button[aria-label^="Tentar novamente: enviar"]')).toBeNull();
  });

  it.each([
    ['SUBSTITUIDO', 'O arquivo foi substituído por outro.'],
    ['RETIRADO', 'O arquivo foi retirado.'],
  ] as const)('mostra %s como informação ao candidato', (situacao, mensagem) => {
    const tela = montar({
      arquivos: [{ ...CONFIRMADO, situacao, mensagem: null, acoes: { podeRemover: false } }],
    });
    const item = tela.querySelector('.uni-uploader__item');

    expect(item?.textContent).toContain(mensagem);
    expect(item?.querySelector('[role="status"]')?.textContent).toContain(mensagem);
    expect(item?.querySelector('[role="progressbar"]')).toBeNull();
    expect(item?.querySelector('button[aria-label^="Remover"]')).toBeNull();
    expect(item?.classList.contains('is-error')).toBe(false);
    expect(item?.querySelector('[role="alert"]')).toBeNull();
    expect(item?.querySelector('button[aria-label^="Tentar novamente: enviar"]')).toBeNull();
  });

  it('o resultado da avaliação prevalece sobre o arquivo que o envio guardou em verificação', () => {
    envio.arquivos.set([
      {
        ...CONFIRMADO,
        situacao: 'EM_VERIFICACAO',
        mensagem: 'Em verificação.',
      },
    ]);
    const tela = montar({ arquivos: [CONFIRMADO] });

    expect(tela.querySelectorAll('.uni-uploader__item')).toHaveLength(1);
    expect(tela.querySelector('.uni-uploader__item.is-success')).not.toBeNull();
  });

  it('o arquivo da avaliação não apaga o tamanho que o envio desta sessão já conhecia', () => {
    envio.arquivos.set([
      {
        ...CONFIRMADO,
        situacao: 'EM_VERIFICACAO',
        mensagem: 'Em verificação.',
      },
    ]);
    const tela = montar({
      arquivos: [{ ...CONFIRMADO, tamanhoBytes: null }],
    });

    expect(tela.querySelector('.uni-uploader__item-meta')?.textContent).toContain('2 KB');
  });

  describe('baixar o arquivo enviado', () => {
    const baixar = (tela: HTMLElement): HTMLButtonElement =>
      tela.querySelector('button[aria-label^="Baixar"]') as HTMLButtonElement;

    it('arquivo verificado: o botão Baixar tem nome contextual e pede o download do arquivo', async () => {
      const tela = montar({ arquivos: [CONFIRMADO] });

      expect(baixar(tela).getAttribute('aria-label')).toBe('Baixar Arquivo 1 de Laudo médico');
      baixar(tela).click();
      await cenario.fixture.whenStable();

      expect(envio.baixar).toHaveBeenCalledWith('arquivo-1');
    });

    it('arquivo em verificação: não oferece Baixar', () => {
      const tela = montar({
        arquivos: [{ ...CONFIRMADO, situacao: 'EM_VERIFICACAO', mensagem: 'Em verificação.' }],
      });

      expect(baixar(tela)).toBeNull();
    });

    it('mostra o rótulo e a ordem que a API devolve, mesmo fora da ordem cronológica, e a data do envio, sem o nome original', () => {
      const tela = montar({
        arquivos: [
          {
            ...CONFIRMADO,
            arquivoId: 'b',
            apresentacaoId: 'apresentacao-2',
            rotulo: 'Arquivo 2',
            confirmadoEm: '2026-10-22T13:00:00Z',
          },
          CONFIRMADO,
        ],
      });

      const itens = Array.from(tela.querySelectorAll('.uni-uploader__item'));
      expect(
        itens.map((i) => i.querySelector('.uni-uploader__item-name')?.textContent?.trim()),
      ).toEqual(['Arquivo 2', 'Arquivo 1']);
      expect(itens[1].querySelector('.uni-uploader__item-meta')?.textContent).toBe(
        'PDF · 2 KB · enviado em 22/10/2026, 09:33',
      );
      expect(tela.textContent).not.toContain('.pdf');
    });

    it('o que o envio confirmou e a avaliação ainda não trouxe vem depois dos arquivos da avaliação, com o rótulo da confirmação', () => {
      envio.arquivos.set([{ ...CONFIRMADO, arquivoId: 'novo', rotulo: 'Arquivo 9' }]);
      const tela = montar({ arquivos: [CONFIRMADO] });

      const nomes = Array.from(tela.querySelectorAll('.uni-uploader__item-name')).map((n) =>
        n.textContent?.trim(),
      );
      expect(nomes).toEqual(['Arquivo 1', 'Arquivo 9']);
    });

    it('o botão Baixar leva o rótulo da API no nome acessível', () => {
      const tela = montar({ arquivos: [{ ...CONFIRMADO, rotulo: 'Arquivo 7' }] });

      expect(tela.querySelector('button[aria-label^="Baixar"]')?.getAttribute('aria-label')).toBe(
        'Baixar Arquivo 7 de Laudo médico',
      );
    });

    it('falha ao obter o acesso: mostra a mensagem com role alert', async () => {
      envio.baixar.mockResolvedValueOnce({ ok: false, mensagem: 'Arquivo não encontrado.' });
      const tela = montar({ arquivos: [CONFIRMADO] });

      baixar(tela).click();
      await cenario.fixture.whenStable();
      cenario.fixture.detectChanges();

      expect(tela.querySelector('[role="alert"]')?.textContent).toContain(
        'Arquivo não encontrado.',
      );
    });

    it('o acesso que falha sem resposta também avisa o candidato', async () => {
      envio.baixar.mockRejectedValueOnce(new Error('rede'));
      const tela = montar({ arquivos: [CONFIRMADO] });

      baixar(tela).click();
      await cenario.fixture.whenStable();
      cenario.fixture.detectChanges();

      expect(tela.querySelector('[role="alert"]')?.textContent).toContain(
        'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
      );
    });

    it('imagem JPEG aparece com o rótulo JPG da zona de envio', () => {
      const tela = montar({ arquivos: [{ ...CONFIRMADO, tipoDeMidia: 'image/jpeg' }] });

      expect(tela.querySelector('.uni-uploader__item-meta')?.textContent).toMatch(/^JPG · /);
    });

    it('cliques repetidos enquanto o acesso é pedido disparam um download só', async () => {
      let terminar: (d: Awaited<ReturnType<typeof envio.baixar>>) => void = () => undefined;
      envio.baixar.mockImplementationOnce(() => new Promise((resolve) => (terminar = resolve)));
      const tela = montar({ arquivos: [CONFIRMADO] });

      baixar(tela).click();
      baixar(tela).click();
      terminar({ ok: true });
      await cenario.fixture.whenStable();

      expect(envio.baixar).toHaveBeenCalledTimes(1);
    });
  });

  it('anuncia as fases do envio no leitor de tela', async () => {
    let andar: (fase: 'enviando' | 'confirmando', progresso: number) => void = () => undefined;
    let terminar: (d: Awaited<ReturnType<typeof envio.enviar>>) => void = () => undefined;
    envio.enviar.mockImplementationOnce((_alvo, _arquivo, aoAndar) => {
      andar = aoAndar;
      return new Promise((resolve) => (terminar = resolve));
    });
    const tela = montar();
    await escolher(arquivo('laudo.pdf'));
    const anuncio = (): string => tela.querySelector('[role="status"]')?.textContent?.trim() ?? '';

    andar('enviando', 50);
    cenario.fixture.detectChanges();
    const durante = anuncio();
    andar('confirmando', 100);
    cenario.fixture.detectChanges();

    expect(durante).not.toBe('');
    expect(anuncio()).not.toBe(durante);
    terminar({ ok: true, arquivo: CONFIRMADO });
  });
});
