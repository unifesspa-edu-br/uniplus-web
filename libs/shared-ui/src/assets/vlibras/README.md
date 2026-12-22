# VLibras — bundle self-hosted

Widget VLibras vendorizado (não vem do CDN `vlibras.gov.br`) para atender à
CSP de produção (commit `48d1c56`). Consumido por `VlibrasLoaderComponent`
(`libs/shared-ui/src/lib/components/vlibras-loader/vlibras-loader.ts`).

## Patch manual em `vlibras-plugin.js` (Story #446 / Task #454)

O bundle webpack embute seu próprio `publicPath` (`o.p`) usado exclusivamente
para o lazy-load de `vlibras-plugin.chunk.js` — **não** é o mesmo `rootPath`
que `VlibrasLoaderComponent` passa para `new window.VLibras.Widget(rootPath)`
(esse último só afeta os assets carregados pelo `Player`, via chunk já
carregado).

Vendorizado originalmente como:

```js
o.p = "/assets/shared-ui/vlibras/", (() => { ...
```

Absoluto e hardcoded — ignora `<base href>`, então quebraria o carregamento
do chunk sob subpath (`/portal/`, `/selecao/` etc., Feature #444). Corrigido
para derivar do `<script>` que efetivamente carregou o bundle (mesmo valor
que `VlibrasLoaderComponent.scriptSrc()` resolve, já relativo ao base href):

```js
o.p = (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/[^/]*$/, "") : "/assets/shared-ui/vlibras/"), (() => { ...
```

`document.currentScript` é válido durante a execução síncrona de topo do
próprio `<script>` (mesmo com `async = true`), técnica equivalente ao
`output.publicPath: 'auto'` de builds webpack mais recentes.

**Ao atualizar o bundle vendorizado**: reaplicar este patch — buscar a única
ocorrência de `o.p = "..."` perto do fim do arquivo minificado e substituir
pela expressão acima. `node --check vlibras-plugin.js` valida a sintaxe.

## Ajuste manual em `vlibras-plugin.chunk.js`: clique dentro de diálogo

Com o painel aberto, o plugin captura o clique no `document`, cancela a ação
padrão e, no lugar do clique em um botão, oferece «Interagir», acrescentado ao
`body`. Sob um `<dialog>` modal esse «Interagir» fica atrás do diálogo e inerte:
nenhum botão do diálogo responde, nem por clique nem por Enter ou Espaço, e o
rótulo de um campo não o foca nem marca a caixa.

Na função que trata o clique capturado (`loadTextCaptureScript`), o clique
dentro de um diálogo aberto só pede a tradução do texto: não é cancelado, não
abre o «Interagir» e não passa pela marcação de caixa que o plugin faz por conta
própria (ela não emite `change`, e a aplicação não fica sabendo). Fora de
diálogo nada muda.

São duas trocas. Original:

```js
if(!w(e))return;t.preventDefault(),t.stopPropagation();
window.plugin.translate(i);const s=
```

Ajustado:

```js
if(!w(e))return;const emDialogo=e.closest("dialog[open]");emDialogo||(t.preventDefault(),t.stopPropagation());
window.plugin.translate(i);if(emDialogo)return;const s=
```

## Número de versão na URL dos dois arquivos

O Nginx serve `.js` com cache de um ano e `immutable`, e os dois arquivos têm
nome fixo. O carregador pede `vlibras-plugin.js?v=2` (`vlibras-loader.ts`), e o
`o.u` de `vlibras-plugin.js` pede `vlibras-plugin.chunk.js?v=2`. **A cada
alteração em qualquer um dos dois, aumentar o número nos dois lugares.**

Depois de reaplicar os ajustes, validar com `node --check` e conferir no
navegador com o painel aberto (`sessao-encerrada-com-vlibras` no `selecao-e2e`).
