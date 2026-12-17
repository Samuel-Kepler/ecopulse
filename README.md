# EcoPulse

**Veja quanto contexto veio do cache e estime o impacto da sua sessão de programação.**

[English](README.en.md) · [Instalação](#instalação) · [Como calculamos](docs/METODOLOGIA.md) · [Download](https://github.com/Samuel-Kepler/ecopulse/releases/tag/v0.4.3)

![EcoPulse no Codex: a resposta termina e o cartão mostra tokens, cache, água, energia e emissões](docs/media/ecopulse.gif)

O cartão acima apareceu depois de um “oi”. **Os 28.296 tokens são da sessão, não do cumprimento.** O EcoPulse extrai os contadores registrados pelo Codex ou Claude Code e usa cenários para estimar água, energia e emissões. O painel permite trocar a região e o resfriamento sem mudar o histórico.

> Os tokens vêm dos registros locais. Os impactos são estimativas, não medições do provedor. Os intervalos variam um parâmetro de cada vez e não representam limites físicos.

## Instalação

Use **Node.js 24 ou 26**. Para plugins, tenha Git e o cliente atualizado. Escolha um caminho: o plugin já vem compilado e não exige a CLI global. Execute os comandos no terminal do sistema.

### Codex

```sh
codex plugin marketplace add Samuel-Kepler/ecopulse
codex plugin add ecopulse@samuel-kepler
```

Reabra o Codex, entre em `/hooks` → **Stop** e revise o comando do EcoPulse antes de confiar. Ao terminar uma resposta com uso registrado, procure o cartão. `plugin contents changed`? Feche o cliente, abra uma nova sessão e revise de novo. Atualizações podem exigir nova aprovação. Não desative a proteção. Para conferir a instalação: `codex plugin list --marketplace samuel-kepler`.

### Claude Code

```sh
claude plugin marketplace add Samuel-Kepler/ecopulse
claude plugin install ecopulse@samuel-kepler
```

Reinicie e use `/ecopulse:eco`. O hook salva um resumo local; o cartão automático da captura é do Codex.

### Terminal e painel offline

```sh
npm install -g --ignore-scripts https://github.com/Samuel-Kepler/ecopulse/releases/download/v0.4.3/llm-eco-footprint-mcp-0.4.3.tgz
ecopulse report
ecopulse dashboard --region brazil
```

O npm baixa o pacote da release no GitHub, **não** do registro com o nome `ecopulse`. Para conferir a integridade, compare o SHA-256 do pacote baixado com `SHA256SUMS.txt` na release antes de instalá-lo pelo caminho local. Não precisa de chave de API. Sem dados? Conclua uma sessão com uso registrado em um dos clientes e tente de novo.

```sh
ecopulse watch --agent codex --project
ecopulse week --agent claude
ecopulse share --period week
```

Para remover: `codex plugin remove ecopulse@samuel-kepler`, `claude plugin uninstall ecopulse@samuel-kepler` ou `npm uninstall -g llm-eco-footprint-mcp`, conforme sua instalação. Os dados locais ficam separados.

### Atualizando a partir da versão 0.4.2

Se já usa o catálogo `samuel-local`, não mantenha dois hooks ativos. Para migrar, remova apenas o plugin antigo no cliente correspondente (`codex plugin remove ecopulse@samuel-local` ou `claude plugin uninstall ecopulse@samuel-local`), instale pelo novo catálogo acima e revise o hook. Seu histórico em `~/.ecopulse` é independente do catálogo. O nome técnico do pacote da CLI e do servidor MCP continua `llm-eco-footprint-mcp` por compatibilidade.

## Desenvolvimento

Com Node.js 24 ou 26, npm e uma sessão local com uso registrado, na raiz deste checkout:

```sh
npm ci --ignore-scripts
npm run build
npm run eco -- report
npm run eco -- dashboard --region brazil
```

O painel é uma página HTML offline, não um servidor. Use as setas para escolher água, energia ou emissões e clique em **Exportar PNG** para gerar o cartão sem caminhos, nomes de modelo ou identificadores. Atualize executando o comando novamente. O painel abre a semana por padrão e mostra o histórico inteiro se a semana estiver vazia. Para um pacote instalável, `npm pack` e `npm install -g ./llm-eco-footprint-mcp-0.4.3.tgz`. Isso instala o comando `ecopulse` no PATH; a instalação global é opcional. Não é necessário baixar pacotes com nomes parecidos do registro.

| Comando depois de `npm run eco --` | Resultado |
|---|---|
| `report --agent codex` | Última sessão Codex com uso, não necessariamente a conversa atual |
| `week --region brazil` | Hoje e os seis dias anteriores, horário local |
| `today`, `month`, `all` | Hoje, trinta dias ou histórico disponível |
| `watch --agent claude` | Reavalia os arquivos a cada 5 s no terminal; Ctrl+C encerra |
| `insights --period week` | Relatório, contexto em cache e simulação de entrada sem reuso |
| `dashboard --no-open` | Caminho do painel com histórico e cenários |
| `share --period week` | Cartão agregado exportável em PNG |

`--project` limita a saída à pasta atual (não ao repositório pai). Sem filtro, considera todos os projetos locais. `--json` produz JSON para relatórios, `null` sem dados. Use `NO_COLOR=1` ou `ECOPULSE_REDUCED_MOTION=1` para desativar a animação; ela exige terminal interativo de pelo menos 80x16. Região padrão global, resfriamento evaporativo. `--help` lista opções. Comparação sem cache: mantém os tokens e reclassifica leituras como entrada comum, não representa economia garantida.

## Plugins locais

Depois do build, execute **apenas para o cliente escolhido** na raiz. O build prepara a CLI autocontida e o HTML na pasta do plugin. Se alterar o código, gere de novo os arquivos antes de instalar.

```sh
claude plugin marketplace add .
claude plugin install ecopulse@samuel-kepler
# ou
codex plugin marketplace add .
codex plugin add ecopulse@samuel-kepler
```

Reinicie o cliente e confira a aprovação dos hooks. No Codex, use `/hooks` para revisar o comando Stop antes de confiar nele. Sem aprovação, ele não roda. Claude: `/ecopulse:eco`. Codex: selecione a skill `eco` do plugin Ecopulse. O hook `Stop` só processa `transcript_path` se o cliente fornecer um JSONL compatível no diretório autorizado. Grava o resumo local `claude-last.json` ou `codex-last.json`, sem inserir texto no contexto do modelo. No Codex, o evento Stop mostra um cartão cumulativo da sessão pelo canal de avisos (`systemMessage`), não um erro. Para ocultá-lo, defina `ECOPULSE_QUIET=1` antes de abrir o Codex. O cartão é estático; para acompanhar com animação, rode `node dist/cli.js watch --agent codex --project` em outro terminal na raiz do repositório. O monitor acompanha a sessão com uso mais recente no projeto. Em terminais estreitos ou com `ECOPULSE_REDUCED_MOTION=1`, a animação pode ser omitida. Se indisponível, use `watch` em outro terminal. A CLI e o hook não fazem chamadas ao modelo; invocar uma skill pelo cliente pode usar tokens.

**Status line opcional do Claude Code:** caso não tenha uma personalizada, mescle `"statusLine": {"type":"command","command":"ecopulse status --region brazil"}` nas configurações após instalar o comando global. Alternativa: use `node C:/caminho/absoluto/dist/cli.js status --region brazil`. O Codex não recebe essa configuração.

## Privacidade e limites

- Origens: `$CLAUDE_CONFIG_DIR/projects` ou `~/.claude/projects`, `$CODEX_HOME/sessions` ou `~/.codex/sessions`. O processo lê os arquivos locais; retém contagens, modelo sanitizado, horário, agente e hashes de projeto e sessão. Não persiste textos, caminhos ou prompts. Os hashes são pseudônimos, não anonimização criptográfica. `--project` filtra após indexação local.
- `~/.ecopulse/` (ou `ECOPULSE_HOME`) contém cache SQLite por arquivo, relatórios e resumos dos hooks. Para limpar, feche o monitor e remova apenas os artefatos desejados nessa pasta. Arquivos excluídos deixam de contar, mas podem continuar no cache até a limpeza. Não envie HTML, banco ou logs. Revise o PNG antes de postar: período, volumes e cenários ainda são dados pessoais.
- O histórico usa as datas dos eventos, não a data de cópia. Claude: deduplicação por ID de mensagem no arquivo. Codex: diferenças de contadores cumulativos; leitura e escrita de cache são subtraídas da entrada, raciocínio já pertence à saída. Eventos sem data, contadores inválidos ou decrescentes não entram. Formatos internos, forks, resets, subagentes e cópias de logs podem causar lacunas ou sobreposição. Arquivos modificados são relidos; demais usam o cache. Famílias sem perfil (incluindo GPT não reconhecido) usam aproximação média sinalizada.
- Testes: `npm test`. Com Chrome e dados dos dois agentes, gere dashboard e share e rode `node scripts/check-ui.mjs` (grava prévias em ECOPULSE_HOME). O código legado e os quatro comandos MCP estão abaixo.

## Servidor MCP original

<details>
<summary>Configuração, ferramentas e exemplos do MCP</summary>

Projeto desenvolvido no curso **IA para Devs — Programadores do Amanhã**. A ferramenta `analyze_claude_code_session` usa contadores locais do Claude Code para estimar a pegada ecológica.

## Rodando na sua máquina (para quem clonou o repositório)

Requisitos: Node.js 24 ou 26 (LTS) e Claude Code instalado.

```bash
git clone https://github.com/Samuel-Kepler/ecopulse.git
cd ecopulse
npm install
npm run build
```

O repositório já vem com um `.mcp.json` na raiz (caminho relativo,
`./dist/index.js`), então basta abrir o Claude Code **dentro dessa pasta**:

```bash
claude
```

Na primeira vez, o Claude Code vai perguntar se você aprova o servidor MCP
`eco-footprint` do projeto — aprove. Depois, confira com `claude mcp list`
ou `/mcp` dentro da sessão.

> Se você mover ou renomear a pasta do projeto depois de já ter aprovado o
> servidor, rode `npm run build` de novo antes de abrir o Claude Code — o
> caminho no `.mcp.json` é relativo à raiz do projeto, então funciona em
> qualquer máquina sem edição.

## Registrando manualmente em outro projeto

Se você quiser usar o servidor a partir de **outro** diretório (não este
repositório), registre com o caminho absoluto do seu clone:

```bash
claude mcp add eco-footprint -- node /caminho/absoluto/para/ecopulse/dist/index.js
```

**Alternativa (Claude Desktop):** adicione o mesmo comando em
`claude_desktop_config.json`, na chave `"mcpServers"`.

## Scripts

| Script          | Descrição                                   |
| --------------- | -------------------------------------------- |
| `npm run build` | Compila TypeScript para `dist/`               |
| `npm start`     | Roda o servidor já compilado                  |
| `npm run dev`   | Roda o servidor via `tsx`, sem build           |
| `npm test`      | Roda a suíte de testes (Vitest)               |

## Ferramentas disponíveis

### 1. `calculate_ecological_footprint`
Estima água (direta e indireta), energia e CO2e para uma quantidade de
tokens informada manualmente.

Entrada: `input_tokens`, `output_tokens`, `cache_read_tokens?`,
`cache_write_tokens?`, `model?`, `cooling_system?`
(`evaporative | hybrid | closed_loop | direct_to_chip`),
`region?` (`global | us | eu | brazil`), `include_offsite_water?`.

A soma de todos os campos de tokens é limitada a 1e12; acima disso a
ferramenta retorna erro de validação.

### 2. `compare_cooling_systems`
Compara a mesma carga de tokens entre os quatro sistemas de resfriamento.
Deixa explícito que **a água off-site (geração de eletricidade) não muda
com o sistema de resfriamento** — só a água on-site varia.

### 3. `get_ecological_benchmarks`
Retorna todas as constantes, fórmulas, presets regionais e limitações
usadas nos cálculos, para auditoria.

### 4. `analyze_claude_code_session`
Lê os logs locais do Claude Code (`~/.claude/projects/<projeto-codificado>/<id>.jsonl`,
ou `$CLAUDE_CONFIG_DIR` se definida) e calcula a pegada com os **tokens reais**
registrados na sessão, em vez de números estimados.

Entrada: `project_path?` (padrão: diretório atual), `session_id?` (padrão:
sessão mais recente), `since?` (data ISO; soma todas as sessões desde essa
data), `cooling_system?`, `region?`.

Regras de segurança e integridade aplicadas pelo parser
(`src/session/claudeCodeLogs.ts`):
- Deduplica respostas pelo `message.id` (a mesma resposta pode aparecer em
  várias linhas do log com o mesmo `usage`).
- Lê **apenas** os campos de uso e o nome do modelo — nunca o conteúdo das
  mensagens.
- Só acessa arquivos dentro do diretório de configuração do Claude Code
  (proteção contra path traversal via `session_id`).
- Linhas malformadas são ignoradas, e a contagem de linhas ignoradas é
  devolvida para transparência.

## Exemplos de uso (dentro do Claude Code)

```
Use a ferramenta calculate_ecological_footprint para 50000 tokens de
entrada e 2000 tokens de saída do claude-sonnet-5, região brazil.
```

```
Compare os sistemas de resfriamento para 1 milhão de tokens de saída.
```

```
Analise a pegada ecológica da minha sessão atual do Claude Code.
```

</details>

## Premissas e fontes

Todas as constantes ficam em `src/math/benchmarks.ts`, com comentários
indicando que são premissas de ordem de grandeza — não medições.

### Energia por 1.000 tokens de SAÍDA (kWh)

| Família         | mín      | central  | máx     |
| --------------- | -------- | -------- | ------- |
| large (opus)    | 0.0006   | 0.0012   | 0.0020  |
| medium (sonnet) | 0.0003   | 0.0006   | 0.0010  |
| small (haiku)   | 0.00005  | 0.0001   | 0.00015 |

- Peso dos tokens de **entrada**: `INPUT_WEIGHT = 0.25` (1 token de entrada
  ≈ 1/4 da energia de 1 token de saída — o *prefill* é paralelizável e mais
  barato que o *decode* token a token).
- Peso dos tokens **lidos do cache**: `CACHE_READ_WEIGHT = 0.10` (leitura de
  cache evita recomputação). Tokens **gravados** no cache contam como
  entrada normal.

### Data center

- **PUE** (Power Usage Effectiveness): 1.2 (intervalo típico 1.1–1.25).
- **WUE on-site** (L de água por kWh de **TI**, não da energia total —
  definição da The Green Grid):

| Sistema         | central | faixa típica |
| --------------- | ------- | ------------ |
| evaporative     | 1.2     | 1.0 – 1.8    |
| hybrid          | 0.6     | 0.4 – 0.8    |
| closed_loop     | 0.05    | 0.0 – 0.1    |
| direct_to_chip  | 0.01    | 0.0 – 0.05   |

### Eletricidade (por região)

| Região  | Intensidade de carbono (gCO2e/kWh) | EWIF (L/kWh) |
| ------- | ----------------------------------- | ------------ |
| global  | 480                                  | 3.1          |
| us      | 370                                  | 3.1          |
| eu      | 250                                  | 2.5          |
| brazil  | 90                                   | 3.1 (*)      |

EWIF (Electricity Water Intensity Factor) é a água consumida para gerar
1 kWh de eletricidade — a água **off-site** do artigo *"Making AI Less
Thirsty"* (Li et al.). Presets aproximados; a atualizar com fontes oficiais
(Ember, EPE, EPA).

(*) Em matrizes com muita hidrelétrica, o EWIF depende fortemente do método
de cálculo (evaporação de reservatórios). O valor padrão é conservador; é
configurável via o parâmetro `region`.

### Fórmulas

```
tokens_eq  = output + input*INPUT_WEIGHT + cache_write*INPUT_WEIGHT + cache_read*CACHE_READ_WEIGHT
E_it       = (tokens_eq / 1000) * e_token[família]        # única grandeza com faixa min/central/máx
E_total    = E_it * PUE
W_onsite   = E_it * WUE[resfriamento]                     # sobre a energia de TI, não a total
W_offsite  = E_total * EWIF[região]
W_total    = W_onsite + W_offsite
CO2        = E_total * intensidade_de_carbono[região]
```

Apenas a energia por token (`e_token`) varia em três pontos (mín/central/máx);
PUE, WUE, EWIF e intensidade de carbono usam o valor central do preset
escolhido. A incerteza final do resultado vem da incerteza documentada de
`e_token`, propagada linearmente por todas as fórmulas.

### Evidência e licença

Veja a [metodologia e as fontes](docs/METODOLOGIA.md). Valores por consulta de outros produtos não validam os coeficientes por token. Licença [MIT](LICENSE).

## Limitações

- **Ausência de dados oficiais por token:** as constantes são premissas de
  ordem de grandeza, não medições dos modelos Claude — não há dados oficiais
  públicos de consumo de energia por token para esses modelos.
- **Dependência dos pesos de cache:** o resultado é sensível aos pesos
  atribuídos a cada tipo de token (`INPUT_WEIGHT`, `CACHE_READ_WEIGHT`);
  como o cache costuma dominar os tokens equivalentes de uma sessão, mudar
  esses pesos altera a pegada estimada quase na mesma proporção.
- **Localização desconhecida do data center:** não há como saber em qual
  data center (ou região) a requisição foi de fato processada — os presets
  regionais (`global`, `us`, `eu`, `brazil`) são aproximações escolhidas
  manualmente pelo usuário, não detectadas automaticamente, e o data center
  real pode ter clima, hardware e matriz elétrica bem diferentes do preset.
- O formato dos logs do Claude Code é interno e pode mudar sem aviso; o
  parser está isolado em `src/session/claudeCodeLogs.ts` e coberto por
  testes com fixtures, para que uma mudança de formato quebre os testes
  antes de quebrar em produção.
- Modelos não reconhecidos (nem Claude nem heurísticas conhecidas de outros
  provedores) caem no tier `medium`, com aviso explícito de fallback na
  resposta.

## Estrutura do servidor original

```
ecopulse/
├── package.json
├── tsconfig.json
├── README.md
├── src/
│   ├── index.ts                      # Cria o McpServer e registra as tools
│   ├── types/index.ts                # Tipos e schemas Zod
│   ├── math/
│   │   ├── calculator.ts             # Funções puras de cálculo
│   │   ├── benchmarks.ts             # Constantes (e_token, PUE, WUE, EWIF, CI)
│   │   └── format.ts                 # Arredondamento e formatação de unidades
│   ├── profiles/
│   │   ├── models.ts                 # Mapeamento modelo -> família/tier
│   │   └── regions.ts                # Presets de intensidade de carbono e EWIF
│   ├── session/
│   │   └── claudeCodeLogs.ts         # Leitura dos logs .jsonl do Claude Code
│   └── tools/
│       ├── calculateFootprint.ts     # Tool 1
│       ├── compareCooling.ts         # Tool 2
│       ├── getBenchmarks.ts          # Tool 3
│       └── analyzeSession.ts         # Tool 4
└── tests/
    ├── calculator.test.ts
    ├── models.test.ts
    ├── claudeCodeLogs.test.ts        # Usa fixtures .jsonl falsas
    └── fixtures/session-sample.jsonl
```
