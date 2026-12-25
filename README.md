# FORJA · Dashboard de Treino & Nutrição

Dashboard web local-first para acompanhar **frequência na academia**, **progressão de carga** e **nutrição diária**, com um fluxo de **importação via Coach** (colar texto/JSON → pré-visualizar diff → salvar) e estrutura pronta para automações por API/webhook.

**Dashboard**

![Dashboard](docs/forja-dashboard.png)

**Nutrição**

![Nutrição](docs/forja-nutricao.png)

**Coach com IA**

![Coach com IA](docs/forja-coach.png)

- **Frontend:** Vite + React 18 + TypeScript + Tailwind CSS (dark mode, responsivo para desktop e mobile), instalável como **PWA**
- **Gráficos:** Recharts
- **Estado e validação:** TanStack Query + Zod
- **Persistência:** Supabase (Postgres) com fallback automático para `localStorage`
- **Autenticação:** Supabase Auth — e-mail e senha (Google temporariamente desativado), com dados isolados por usuário via RLS
- **Testes:** Vitest (TMB/metas, 1RM, volume, streak e parser do Coach)
- **CI:** GitHub Actions (typecheck, testes e build a cada push/PR)

---

## Funcionalidades

### 1. Calendário de frequência
- Calendário mensal interativo com dias treinados destacados por cor do grupo muscular.
- Totais do mês: treinos, dias treinados, volume e sequência atual (streak).
- Filtro por grupo muscular/ficha.
- Clique no dia → drawer com sessões, exercícios, séries, repetições, carga (kg), RPE, volume (`peso × reps × séries`), observações, check-in do dia e opção de remover a sessão.

### 2. Progressão de carga
- Seletor de exercício (biblioteca + exercícios personalizados já registrados).
- Histórico por sessão: **carga máxima**, **carga média**, **1RM estimado (Epley)** e **variação percentual vs. sessão anterior**.
- Gráfico de evolução e tabela de histórico.
- Formulário rápido para registrar treino (data, grupo, exercício, carga, reps, séries, RPE, observações). Treinos do mesmo dia + grupo muscular são adicionados à mesma sessão.
- **Plano de treino editável** (padrão ABC: Treino A costas/bíceps, Treino B peito/ombro/tríceps, Treino C MMII) exibido na página de cargas, com séries, repetições, cadência, descanso e aquecimento. O botão **Editar plano** permite adicionar/remover treinos e exercícios; o plano é salvo no perfil do usuário (metadata do Supabase Auth ou `localStorage`) e também é enviado ao assistente Coach para reconhecer "treino A/B/C".

### 3. Nutrição diária
- Perfil/objetivo: sexo, idade, peso, altura, atividade diária, objetivo (cutting, recomposição, manutenção, hipertrofia), piso mínimo personalizado e proteína g/kg opcionais.
- Metas calculadas: **calorias mínimas** (piso seguro/BMR ou piso configurado), **calorias ideais** (TDEE ajustado pelo objetivo), **macros sugeridos** (proteína, carboidratos, gordura).
- Gráfico diário com janela de **7 / 14 / 30 dias**:
  - barras de **calorias consumidas**;
  - linha de **calorias mínimas** (tracejada, âmbar);
  - linha de **calorias ideais** (cheia, verde);
  - linha de **saldo** (`consumido − ideal`, pontilhada, azul) — opcional.
- Indicador claro do dia: quanto falta para o mínimo, quanto falta para o ideal ou superávit.
- Diário por data com cadastro de alimentos (nome, refeição, horário, quantidade, kcal, proteína, carbo, gordura), edição e exclusão. O gráfico, o saldo e os macros **atualizam imediatamente** (update otimista do TanStack Query).

### 4. Atualizar via Coach FORJA
- Importador de texto/JSON: aceita JSON puro, bloco ` ```json ` ou texto com JSON no meio; normaliza aliases em português e unidades (`"100 kg"`, `"78,4 kg"`, `"9.000"` passos).
- Pré-visualização do diff antes de salvar: sessões novas vs. mescladas, exercícios, séries, refeições, calorias, check-ins e avisos do parser.
- Prompt modelo copiável (e JSON de exemplo para baixar) dentro do app.
- Endpoint opcional: Supabase Edge Function `sync-coach` autenticada por token (veja abaixo).

### 5. Dados
- Seed inicial realista dos últimos 30 dias (treinos em 5 dias/semana com progressão de carga, 5 refeições/dia e check-ins).
- Botões para **recarregar dados de exemplo** e **limpar todos os dados** (mantém o perfil nutricional).
- **Exportação e restauração de backup JSON**: o arquivo inclui treinos, séries, refeições, check-ins, perfil nutricional e plano de treino. A importação valida versão, campos, datas, referências e duplicidades antes de exibir uma pré-visualização; a restauração só substitui os dados após confirmação e funciona tanto no modo local quanto no Supabase (com novos IDs para as linhas).

### 6. Login e contas (multi-usuário)
- Tela de login com e-mail e senha, criar conta e esqueci minha senha. O login com Google está temporariamente desativado (instruções de reativação abaixo).
- Vídeo da forja (`public/forja_video.mp4`, com poster `public/forja.jpg`) no fundo da tela de login: no desktop com os textos sobrepostos e o formulário flutuando sem card; no mobile no topo com degradê escuro. Inclui brilho e faíscas verdes animadas, com `prefers-reduced-motion` respeitado.
- Sessão persistente com renovação automática de token (fluxo PKCE).
- Redefinição de senha por link enviado ao e-mail.
- No primeiro acesso, um **onboarding em 2 etapas** coleta perfil (metas nutricionais) e tipo de treino (AB, ABC, ABCD, ABCDE, Full Body ou outro). Treino, refeições, sono e check-in do dia ficam para as atualizações via Coach ou registro manual.
- Cada usuário só acessa os próprios treinos, refeições, check-ins e perfil nutricional (RLS por `auth.uid()`).
- Avatar com nome/e-mail e botão **Sair** na sidebar, no header mobile e em **Dados & ajustes → Conta**.
- Sem Supabase configurado, o app continua em modo local (sem login).

---

## Rodando localmente

Requisitos: **Node.js 20+** e npm.

```bash
npm install
npm run dev
```

Acesse `http://localhost:5173`.

Sem variáveis de ambiente, o dashboard roda em **modo local**: cria o seed no primeiro acesso e persiste tudo no `localStorage` (chave `forja-dashboard-v1`), sem tela de login.

Com Supabase configurado, o acesso exige login (e-mail/senha).

### Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento Vite |
| `npm run build` | Typecheck (`tsc --noEmit`) + build de produção em `dist/` |
| `npm run preview` | Pré-visualiza o build |
| `npm run typecheck` | Somente checagem de tipos |
| `npm test` | Roda os testes unitários (Vitest) |
| `npm run test:watch` | Testes em modo watch |

### PWA (instalar no celular/desktop)

O build gera `manifest.webmanifest` e service worker (via `vite-plugin-pwa`), com os ícones em `public/`. Em produção (HTTPS), o navegador oferece **Instalar app**; o shell do app fica em cache para abrir offline, mas os dados continuam vindo do Supabase (ou do `localStorage` no modo local).

### CI

O workflow em `.github/workflows/ci.yml` roda `npm ci`, `npm run typecheck`, `npm test` e `npm run build` em todo push na `main` e em pull requests.

---

## Configurando o Supabase e o login

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Abra **SQL Editor** e execute o conteúdo de [`supabase/schema.sql`](supabase/schema.sql). Ele cria:
   - `workout_sessions` (única por `user_id`, `date`, `muscle_group`)
   - `exercise_sets` (FK em cascata para sessões)
   - `nutrition_profiles` (uma linha por usuário, `user_id` como PK)
   - `food_entries`
   - `daily_checkins` (única por `user_id`, `date`)
   - índices, constraints e políticas de RLS por `auth.uid()`.
   > Se você já tinha aplicado a versão anterior (single-user, sem `user_id`), remova as tabelas antigas antes de rodar o schema novo:
   > ```sql
   > drop table if exists public.exercise_sets, public.food_entries, public.daily_checkins,
   >   public.workout_sessions, public.nutrition_profiles cascade;
   > ```
3. Copie `.env.example` para `.env.local` e preencha:

```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anon-publica   # ou sb_publishable_... (nova Publishable key)
# Opcional — se vazio, o app monta <VITE_SUPABASE_URL>/functions/v1/sync-coach
VITE_COACH_SYNC_URL=
```

4. Reinicie o `npm run dev`. O rodapé da sidebar deve mostrar **Fonte: Supabase**.
5. Crie sua conta na tela de login (e-mail e senha).

> **Sobre RLS:** as tabelas usam RLS com `user_id = auth.uid()`. A chave `anon`/publishable pode ficar no frontend; sem login válido o acesso aos dados é negado. A `service_role`/Secret key nunca deve ir para o frontend.
>
> Ao conectar um projeto Supabase vazio, o dashboard **não** aplica seed automaticamente. Entre e use **Dados & ajustes → Recarregar dados de exemplo** para popular os últimos 30 dias.

### URL de redirecionamento (obrigatório para login social e e-mail)

Em **Authentication → URL Configuration**:

- **Site URL:** `http://localhost:5173` (em produção, use seu domínio)
- **Redirect URLs:** adicione `http://localhost:5173/**` e `https://SEU-DOMINIO/**`

### Provedor: E-mail e senha

Em **Authentication → Providers → Email**, mantenha o provedor habilitado.

- Para testar localmente sem confirmar e-mail: desative **Confirm email**.
- Com **Confirm email** ativo, o usuário recebe um link de confirmação antes de entrar.
- O link de **Esqueci minha senha** também usa a Redirect URL configurada.

#### Erro "muitas solicitações / limite de e-mails" ao criar conta

O SMTP embutido do Supabase envia pouquíssimos e-mails por hora (limite global do projeto), então após alguns cadastros com **Confirm email** ativo o signup retorna `over_email_send_rate_limit` (429). Soluções:

1. **Rápido (teste/poucos usuários):** desative **Confirm email** em **Authentication → Providers → Email**. Sem confirmação, o cadastro não envia e-mail e o usuário entra na hora (o "Esqueci minha senha" continua dependendo de SMTP).
2. **Produção (recomendado):** configure um **SMTP próprio** em **Authentication → SMTP Settings** (ex.: Resend, Brevo ou SendGrid) com remetente verificado. Depois ajuste os limites em **Authentication → Rate Limits**.
3. O app agora mostra uma mensagem específica quando esse limite é atingido.

### Provedor: Google (desativado no momento)

1. No [Google Cloud Console](https://console.cloud.google.com/), crie/abra um projeto e configure a **OAuth consent screen**.
2. Em **Credentials → Create credentials → OAuth client ID**, escolha **Web application**.
3. Em **Authorized redirect URIs**, adicione:
   ```text
   https://SEU-PROJECT-REF.supabase.co/auth/v1/callback
   ```
4. Copie **Client ID** e **Client Secret**.
5. No Supabase, em **Authentication → Providers → Google**, habilite o provedor, cole Client ID e Client Secret e salve.

### Mapeamento de dados

| App (camelCase) | Supabase (snake_case) |
| --- | --- |
| `WorkoutSession.muscleGroup` | `workout_sessions.muscle_group` |
| `ExerciseSet.sessionId` | `exercise_sets.session_id` |
| `NutritionProfile.heightCm` / `weightKg` | `nutrition_profiles.height_cm` / `weight_kg` |
| `NutritionProfile.customMinCalories` | `nutrition_profiles.custom_min_calories` |
| `DailyCheckin.weightKg` | `daily_checkins.weight_kg` |

A camada de persistência fica em [`src/lib/repository.ts`](src/lib/repository.ts) e expõe a mesma interface para os dois backends.

---

## Edge Function `sync-coach` (API/webhook opcional)

A função em [`supabase/functions/sync-coach/index.ts`](supabase/functions/sync-coach/index.ts) recebe o mesmo contrato JSON do importador, valida o token, mescla treinos por `(date, muscle_group)` e grava sessões, séries, refeições e check-ins usando a service role key. Como a função ignora RLS, os registros são gravados na conta indicada pelo secret `SYNC_USER_ID` (UUID do usuário em **Authentication → Users**). Enquanto `COACH_SYNC_TOKEN` não existir, a função aceita o token legado; defina o novo secret e remova o antigo para concluir a migração.

### Deploy

```bash
npm install -g supabase
supabase login
supabase link --project-ref SEU_PROJECT_REF

# Token longo e aleatório que será enviado no header Authorization
# SYNC_USER_ID = UUID do usuário dono dos dados (Authentication → Users)
supabase secrets set COACH_SYNC_TOKEN=um-token-longo-e-aleatorio SYNC_USER_ID=00000000-0000-0000-0000-000000000000

# --no-verify-jwt permite usar um token próprio em vez de um JWT do Supabase
supabase functions deploy sync-coach --no-verify-jwt
```

`SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` são injetados automaticamente pelo runtime. O endpoint fica:

```text
POST https://SEU-PROJETO.supabase.co/functions/v1/sync-coach
Authorization: Bearer <COACH_SYNC_TOKEN>
Content-Type: application/json
```

### Exemplo com curl

Salve o JSON no arquivo `resumo-coach.json` e execute:

```bash
curl -X POST "https://SEU-PROJETO.supabase.co/functions/v1/sync-coach" \
  -H "Authorization: Bearer $COACH_SYNC_TOKEN" \
  -H "Content-Type: application/json" \
  --data-binary @resumo-coach.json
```

Resposta de sucesso:

```json
{
  "ok": true,
  "result": { "days": 1, "sessions": 1, "exercises": 4, "foods": 6, "checkins": 1 }
}
```

Erros retornam `{ "error": "..." }` com status `400` (payload inválido), `401` (token inválido) ou `500` (falha ao gravar).

---

## Contrato JSON do importador Coach

O contrato é versionado e vive em `days[]`. Um único dia na raiz do objeto também é aceito, assim como um array de dias.

```json
{
  "version": 1,
  "days": [
    {
      "date": "2026-12-21",
      "muscleGroup": "Peito & Tríceps",
      "notes": "Sessão sólida, cargas subindo.",
      "exercises": [
        { "exercise": "Supino Reto", "weight": 80, "reps": 8, "sets": 4, "rpe": 8.5 },
        { "exercise": "Supino Inclinado", "weight": 60, "reps": 10, "sets": 3, "rpe": 8 }
      ],
      "meals": [
        {
          "name": "Pão integral",
          "meal": "Café da manhã",
          "time": "07:30",
          "quantity": "2 fatias",
          "calories": 160,
          "protein": 8,
          "carbs": 28,
          "fat": 2
        },
        {
          "name": "Frango grelhado",
          "meal": "Almoço",
          "time": "12:30",
          "quantity": "180 g",
          "calories": 300,
          "protein": 55,
          "carbs": 0,
          "fat": 7
        }
      ],
      "checkin": {
        "weightKg": 78.6,
        "sleepHours": 7.5,
        "steps": 9200,
        "notes": ""
      }
    }
  ]
}
```

### Campos

| Campo | Obrigatório | Regras |
| --- | --- | --- |
| `days[]` | sim | 1+ dias. Alternativamente, um único dia na raiz ou um array de dias. |
| `days[].date` | sim | `YYYY-MM-DD`. O parser do app também aceita `DD/MM/AAAA` e `hoje`/`today`. |
| `days[].muscleGroup` | não | Padrão `"Full Body"`. Sugestão: `Peito & Tríceps`, `Costas & Bíceps`, `Pernas`, `Ombros`, `Full Body`, `Core`. |
| `days[].notes` | não | Texto livre. |
| `days[].exercises[]` | não | Lista de exercícios. |
| `exercises[].exercise` | sim | Nome do exercício. |
| `exercises[].weight` | sim | Número ≥ 0 (kg). `0` para peso corporal. |
| `exercises[].reps` | sim | Inteiro ≥ 1 (repetições por série). |
| `exercises[].sets` | sim | Inteiro ≥ 1 (quantidade de séries). |
| `exercises[].rpe` | não | Número de 0 a 10 ou `null`. |
| `days[].meals[]` | não | Lista de alimentos/refeições. |
| `meals[].name` | sim | Nome do alimento. |
| `meals[].meal` | não | Padrão `"Refeição"`. Sugestão: `Café da manhã`, `Almoço`, `Lanche`, `Pré-treino`, `Jantar`, `Ceia`. |
| `meals[].time` | não | Texto (`"12:30"`). |
| `meals[].quantity` | não | Texto (`"180 g"`). |
| `meals[].calories` | não* | Número ≥ 0. Se ausente, calculado como `4×P + 4×C + 9×G`. |
| `meals[].protein` / `carbs` / `fat` | não | Números ≥ 0 em gramas. |
| `days[].checkin` | não | Objeto ou `null`. |
| `checkin.weightKg` / `sleepHours` / `steps` / `notes` | não | Peso (kg), sono (0–24 h), passos (inteiro ≥ 0), texto livre. |

\* Pelo menos calorias ou um macro precisa ser informado para o alimento ser útil.

### Regras e tolerâncias do parser (app)

- Extrai JSON de blocos markdown, texto antes/depois ou JSON puro.
- Normaliza chaves em português e sem acento: `data`, `treino`, `grupoMuscular`, `exercicios`, `exercicio`, `carga`, `repeticoes`, `series`, `alimentos`, `refeicao`, `calorias`, `proteina`, `carboidratos`, `gordura`, `checkin`, `peso`, `sono`, `passos`, etc.
- Converte strings com unidades: `"100 kg"` → `100`, `"78,4 kg"` → `78.4`, `"9.000"` → `9000`.
- Aceita refeições agrupadas por refeição: `"meals": { "Almoço": [ ... ] }`.
- Itens inválidos geram **avisos** e são ignorados; se nada válido restar, a importação é bloqueada com mensagem de erro.
- Validação final com **Zod** antes da pré-visualização.
- O prompt modelo completo, pronto para copiar, fica na aba **Atualizar via Coach** e é gerado por [`src/lib/prompt.ts`](src/lib/prompt.ts). Ele já inclui o perfil e o tipo de treino do usuário e instrui o Coach a **fazer perguntas antes do JSON** (treino, refeições, sono e passos) e só devolver o JSON quando os dados forem respondidos (ou se você pedir "pode gerar").

### Coach FORJA integrado (chat)

A aba **Coach FORJA** também tem um chat que dispensa copiar/colar: o app envia a conversa para a Edge Function `coach`, que guarda a chave do Google e valida o JWT do usuário.

```bash
supabase secrets set COACH_API_KEY=sua-chave-do-google-ai-studio
supabase functions deploy coach
# opcional: trocar o modelo principal
supabase secrets set COACH_MODEL=<id-do-modelo-google>
# opcional: modelo alternativo usado se o principal falhar
supabase secrets set COACH_FALLBACK_MODEL=<id-do-modelo-alternativo>
```

Migração de secrets: enquanto `COACH_API_KEY` não existir, a função aceita o secret legado da chave. Defina `COACH_API_KEY` e remova o secret antigo para concluir a migração.

No app, a aba Coach FORJA abre uma tela dedicada de chat em tela cheia (na paleta escura/lima do FORJA): escreva a mensagem, escolha uma sugestão ou toque no microfone para gravar um áudio de até 60 segundos. O áudio é convertido no navegador para WAV mono 16 kHz e enviado ao Coach como `inlineData`, então funciona em qualquer navegador moderno (Chrome, Edge, Safari, Firefox) com permissão de microfone em HTTPS/localhost. Enquanto uma resposta não chega, o campo, o microfone e o botão de enviar ficam bloqueados (evita envios duplicados). Quando o Coach devolver o JSON, abre automaticamente a **pré-visualização** para revisar treinos, refeições e check-in antes de clicar em **Salvar no dashboard**. O botão **Colar JSON** abre o modo manual, o prompt modelo e os detalhes de API/webhook. A Edge Function valida formato/tamanho dos áudios (limite de ~3,5 MB em base64 por áudio e ~8 MB por conversa), tenta novamente em erros temporários (429/5xx/404) e usa `COACH_FALLBACK_MODEL` se o modelo principal falhar; após uma falha, use **Tentar novamente** ou **Nova conversa**. A chave nunca vai para o frontend.

### Como o diff é aplicado

- **Treino:** se já existe sessão com a mesma `date` + `muscleGroup`, os exercícios são adicionados a ela (mesclagem); senão uma nova sessão é criada.
- **Refeições:** cada item é inserido como um novo `food_entries` na data do dia. Reimportar o mesmo dia duplica refeições (o preview mostra a quantidade antes de confirmar).
- **Check-in:** upsert por usuário + `date` (substitui o check-in existente daquele dia).
- Nada é gravado até clicar em **Salvar no dashboard**.

---

## Cálculos

Tudo em [`src/lib/calculations.ts`](src/lib/calculations.ts) (funções puras):

| Cálculo | Fórmula |
| --- | --- |
| **TMB** | Mifflin-St Jeor: `10×peso + 6,25×altura − 5×idade + 5` (homem) ou `−161` (mulher) |
| **TDEE** | `TMB × multiplicador` — sedentário 1,2 · leve 1,375 · moderado 1,55 · alto 1,725 · atleta 1,9 |
| **Calorias ideais** | `TDEE × (1 + ajuste)` — cutting −20%, recomposição −10%, manutenção 0%, hipertrofia +10% |
| **Calorias mínimas** | piso personalizado, se informado; senão `max(TMB, piso seguro)` com 1500 kcal (homem) / 1200 kcal (mulher) |
| **Proteína** | `g/kg × peso` — cutting 2,2 · recomposição 2,0 · hipertrofia 1,8 · manutenção 1,6 (ou valor personalizado) |
| **Gordura** | 25% das calorias ideais ÷ 9 |
| **Carboidratos** | calorias restantes ÷ 4 |
| **1RM (Epley)** | `peso × (1 + reps/30)` (reps = 1 → o próprio peso) |
| **Volume** | `peso × reps × séries` |
| **Streak** | dias consecutivos com treino, contando a partir de hoje (ou de ontem, se ainda não treinou hoje) |

As metas são apenas estimativas e não substituem orientação médica ou nutricional.

---

## Testes

```bash
npm test
```

Cobertura atual:
- [`src/lib/calculations.test.ts`](src/lib/calculations.test.ts): TMB masculina/feminina, TDEE, metas por objetivo, piso customizado, macros, saldo calórico, 1RM Epley, volume e streak.
- [`src/lib/coachParser.test.ts`](src/lib/coachParser.test.ts): extração de JSON em markdown/texto, contrato oficial, aliases em português com unidades, refeições agrupadas, dia único, avisos, erros e preview do diff.

---

## Estrutura do projeto

```text
.
├─ src/
│  ├─ auth/AuthProvider.tsx     # sessão Supabase, recuperação de senha, signOut
│  ├─ components/
│  │  ├─ AppShell.tsx          # sidebar desktop + bottom nav mobile + conta
│  │  ├─ CalorieChart.tsx      # ComposedChart: barras + mínimo + ideal + saldo
│  │  ├─ Toast.tsx             # notificações
│  │  └─ ui.tsx                # Button, Card, Drawer, Modal, StatCard, campos...
│  ├─ hooks/useData.ts         # TanStack Query + mutações otimistas
│  ├─ lib/
│  │  ├─ analytics.ts          # agregações (histórico, séries, streak, totais)
│  │  ├─ calculations.ts       # funções puras de TMB/metas/1RM/volume
│  │  ├─ constants.ts          # labels, multiplicadores, biblioteca de exercícios
│  │  ├─ dates.ts              # helpers date-fns (pt-BR)
│  │  ├─ coach.ts               # cliente do chat (texto + áudio) da Edge Function coach
│  │  ├─ coachParser.ts       # extração + normalização + Zod + preview do diff
│  │  ├─ prompt.ts             # prompt modelo e JSON de exemplo
│  │  ├─ repository.ts         # Supabase ou localStorage (mesma interface)
│  │  ├─ seed.ts               # gerador determinístico dos últimos 30 dias
│  │  ├─ status.ts             # mensagens de saldo calórico do dia
│  │  ├─ supabase.ts           # client condicional às variáveis de ambiente
│  │  ├─ utils.ts              # cn, formatação pt-BR, percentuais
│  │  └─ voice.ts              # gravação e conversão de áudio (WAV 16 kHz) para o Coach
│  ├─ pages/                   # Login, ResetPassword, Overview, Calendar, Load, Nutrition, Coach, Settings
│  ├─ types/index.ts
│  ├─ App.tsx
│  ├─ main.tsx
│  └─ index.css
├─ supabase/
│  ├─ schema.sql               # tabelas, índices, constraints e RLS
│  └─ functions/
│     ├─ coach/index.ts       # proxy autenticado do Coach (texto + áudio)
│     └─ sync-coach/index.ts
├─ .env.example
├─ index.html
├─ tailwind.config.js
├─ vite.config.ts
└─ vitest.config.ts
```

---

## Solução de problemas

- **“Não foi possível carregar os dados” com Supabase:** confirme `VITE_SUPABASE_URL` (sem `/rest/v1/` no final) e `VITE_SUPABASE_ANON_KEY`, se o `schema.sql` novo (com `user_id`) foi aplicado e se você está autenticado. Reinicie o Vite após alterar `.env.local`.
- **Login com Google retorna erro de provedor:** verifique se o provedor está habilitado em **Authentication → Providers → Google**, se Client ID e Client Secret estão corretos e se a redirect URI `https://SEU-PROJECT-REF.supabase.co/auth/v1/callback` foi cadastrada no Google Cloud Console.
- **Login social redireciona para localhost errado:** ajuste **Site URL** e **Redirect URLs** em **Authentication → URL Configuration**.
- **Voltar ao modo local sem login:** remova as variáveis do Supabase (ou renomeie `.env.local`) e reinicie. Os dados locais ficam no `localStorage` daquele navegador/origem.
- **Seed não aparece no Supabase:** o seed automático só ocorre no modo local. Entre e use **Dados & ajustes → Recarregar dados de exemplo**.
- **Edge Function retorna 401/500:** confira `Authorization: Bearer <COACH_SYNC_TOKEN>`, se os secrets `COACH_SYNC_TOKEN` e `SYNC_USER_ID` (UUID válido) foram definidos e se o deploy usou `--no-verify-jwt`.
- **Importação do Coach rejeitada:** copie o **prompt modelo** na aba do Coach FORJA, gere novamente a resposta e verifique se o JSON começa com `{` ou `[`.

