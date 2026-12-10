# Suíte de regressão do processo seletivo (`regressao-e2e`)

Suíte sob demanda em Playwright para verificar, caso a caso, as regras de inscrição do **PSR 2027 (Edital 50/2026)** e da **Medicina 2027 (Edital 51/2026)** contra o ambiente **local** ou de **homologação (HML)**.

- **Nunca roda na verificação obrigatória de pull request.**
- **Bloqueia execução contra produção** antes de qualquer requisição.
- **Nunca guarda senhas ou dados pessoais reais** no repositório (CPF sempre no formato `***.999.999-**`).

No PSR 2027, a indicação do curso para a lista de espera é obrigatória e deve corresponder à 1ª ou à 2ª opção escolhida. O edital de Medicina 2027 não prevê essa indicação.

Os cenários por API conferem os termos segundo as regras do formulário publicado. Um erro de desenho da tela, como mostrar um termo que essas regras escondem, só é detectado pelos testes de tela.

## Comandos locais

```bash
# 1. Regenerar os cenários a partir dos documentos de configuração
REGRESSAO_DOCUMENTO_PSR=/caminho/psr.json REGRESSAO_DOCUMENTO_MEDICINA=/caminho/medicina.json npm run e2e:regressao:gerar

# 2. Rodar as guardas locais (sem acesso remoto; o teste de redirecionamento usa o Chromium e servidores locais)
npm run e2e:regressao:guardas

# 3. Rodar os cenários de API contra HML (usando processos já cadastrados)
REGRESSAO_AMBIENTE=hml \
PROCESSO_ID_PSR=<uuid-psr-hml> \
PROCESSO_ID_MEDICINA=<uuid-medicina-hml> \
REGRESSAO_ADMIN_USUARIO=<usuario> \
REGRESSAO_ADMIN_SENHA=<senha> \
REGRESSAO_CANDIDATO_USUARIO=<usuario> \
REGRESSAO_CANDIDATO_SENHA=<senha> \
npx playwright test --config=apps/regressao-e2e/playwright.config.ts --project=api-regressao
```

## Relatório por caso

Cada execução grava o relatório estruturado em `tmp/playwright/regressao-e2e-relatorio/`:

- `relatorio.json`
- `relatorio.md`

Cada linha registra resultado (`APROVADO`, `REPROVADO` ou `IGNORADO`), mensagem higienizada, modalidades gravadas, FADA, indicação da lista de espera e termos aceitos. Traces de rede ficam desativados para não gravar credenciais ou tokens. Capturas de tela e vídeos ficam desativados por padrão. Para habilitá-los somente em execução local, defina `REGRESSAO_CAPTURAR_MIDIA_SUCESSO=true`. Essas mídias mostram os dados da pessoa de teste, como nome, e-mail e CPF. Use a opção apenas com pessoas fictícias, nunca com dados de uma pessoa real. O workflow mantém a opção desligada.

No workflow manual do GitHub Actions (`.github/workflows/regressao-processo-seletivo.yml`), a execução de `api-regressao`, `tela-regressao` ou `todos` exige `processo_id_psr` e `processo_id_medicina` (nos inputs ou nas variáveis `REGRESSAO_PROCESSO_ID_PSR` e `REGRESSAO_PROCESSO_ID_MEDICINA` do ambiente `hml`).

As opções `tela-regressao` e `todos` do workflow não incluem `TELA-03`. Para executá-lo, com as variáveis descritas abaixo, rode `npx playwright test --config=apps/regressao-e2e/playwright.config.ts --project=tela-regressao --grep TELA-03`.

Para criar processos isolados, informe os caminhos `REGRESSAO_DOCUMENTO_PSR` e `REGRESSAO_DOCUMENTO_MEDICINA`. Cada identificador `PROCESSO_ID_PSR` ou `PROCESSO_ID_MEDICINA` informado dispensa a criação daquele processo. Opcionalmente, `REGRESSAO_SUBSTITUICOES` aponta para um JSON que associa códigos do documento aos códigos do ambiente; apenas textos exatamente iguais são substituídos.

O cenário `TELA-03`, exclusivo de homologação (`REGRESSAO_AMBIENTE=hml`) no projeto `tela-regressao`, exige as credenciais e `REGRESSAO_DOCUMENTO_PSR`, mesmo quando se informa `PROCESSO_ID_PSR`. Ele escolhe um tipo exigido pelo documento sem modelo ativo, cadastra e ativa um modelo PDF pela configuração, publica um novo PSR isolado e confere, na gestão, o download da cópia guardada na publicação byte a byte. Se todos os tipos exigidos já tiverem modelo ativo, o cenário falha sem substituí-los. Cada execução deixa um processo publicado; o modelo criado é inativado ao final, inclusive em caso de falha.

Para manter modelos, informe opcionalmente `REGRESSAO_CADASTROS_USUARIO` e `REGRESSAO_CADASTROS_SENHA` juntos. Sem essas variáveis, usa-se a conta administrativa da suíte. As credenciais seguem as mesmas regras de proteção do relatório e os endereços da configuração e da gestão usam a origem de `REGRESSAO_PORTAL_URL`.

O acesso usa autorização de dispositivo por HTTP, com o cliente público `uniplus-instalacao-roteiros`. `REGRESSAO_OIDC_CLIENT_ID` altera o cliente e `REGRESSAO_OIDC_ISSUER_URL` altera o emissor. Os endereços são restritos aos hosts locais ou de homologação autorizados.

Na execução de tela, o Chromium usa um proxy local que valida o destino de cada conexão, inclusive nos redirecionamentos para endereços IP literais. A resolução de nomes e a guarda de requisições também restringem os destinos permitidos.

No ambiente local, `REGRESSAO_ARQUIVOS_URL` permite substituir a origem padrão dos arquivos (`http://localhost:9000`) por outra origem da própria máquina.
