# PRD — Verbindo: Agent-Native Authenticated Infrastructure

**Status:** Draft v1.0
**Author:** Verbindo Product
**Last updated:** 2026-05-17
**Target release:** v1 (MVP) — Q3 2026

---

## 1. Executive Summary

Verbindo is **self-operating connection infrastructure for AI agents**. Where traditional integration platforms expose APIs that humans wire together through code, Verbindo exposes a single MCP (Model Context Protocol) surface that lets AI agents *discover, authenticate, execute, and operate* third-party SaaS tools autonomously.

In one sentence:

> Verbindo is the authentication, permission, and execution layer that turns any SaaS tool into something an AI agent can use safely — with one MCP endpoint and one API key.

This positions Verbindo not as "another integrations platform" but as a new category: **agent-native authenticated infrastructure**.

---

## 2. Problem Statement

### 2.1 The shift from human-driven to agent-driven software

Classical SaaS UX:

```
Human → clicks UI → triggers action
```

Agent-native UX:

```
Agent → decides action → executes via API
```

Agents do not browse documentation, do not click "Connect with Google", and do not maintain per-provider client libraries. They need infrastructure that resolves these concerns *at runtime*, on their behalf.

### 2.2 What developers building AI agents face today

Building an agent that can use Gmail, Slack, HubSpot, Notion, and Google Calendar requires:

- Implementing OAuth 2.0 / OIDC flows per provider
- Reading and maintaining 5+ API specifications
- Storing and rotating refresh tokens securely
- Handling per-provider retry / pagination / rate-limit semantics
- Building per-provider connector logic
- Building per-provider permission and revocation UI
- Solving the *bootstrapping problem*: how does the agent ask the human to grant access mid-conversation?

This is weeks of work *before* the agent does anything useful — and it is duplicated across every team building an agent.

### 2.3 Why MCP changes the equation

MCP is the first widely-adopted protocol that lets agents *discover tools at runtime* with typed schemas, capabilities, and permission metadata. It is the natural transport for agent-native infrastructure. By exposing Verbindo *as* an MCP server, we eliminate the need for a custom SDK on the agent side.

---

## 3. Vision

```
Human
  ↕
AI Agent
  ↕
Verbindo MCP
  ↕
SaaS tools (Gmail, Slack, HubSpot, Notion, …)
```

Verbindo owns:

1. **Auth** — OAuth flows, token vault, refresh, revocation
2. **Permissions** — scopes, approvals, sandboxing
3. **Execution** — unified action invocation across providers
4. **Normalization** — consistent schemas across providers where it adds value
5. **Observability** — execution logs, audit trail, retries

A developer adds Verbindo once. From that point on, their agent can use any tool Verbindo supports — including new ones added after the agent ships.

---

## 4. Goals & Non-Goals

### 4.1 Goals (v1)

- A single hosted MCP endpoint that exposes every Verbindo-supported tool to an agent
- Hosted OAuth flows so developers never touch provider auth UIs
- Connection lifecycle (create, status, refresh, revoke) addressable from the agent's side
- Unified action execution with consistent error semantics
- Execution logs / audit trail per connection and per action
- Production-grade security: scope minimization, secret storage, revocation, audit

### 4.2 Non-goals (v1)

- A no-code workflow builder (Zapier-style)
- A drag-and-drop frontend integration UI for end users
- Real-time streaming / webhook subscription management (v2)
- Custom connector SDK for end-developers to ship their own providers (v2)
- Multi-tenant white-label hosted UI for connect flows beyond the default branded page (v2)
- Approval-workflow engine with rich UI (v2 — v1 ships primitives only)

---

## 5. Target Users & Personas

### 5.1 Primary: AI Agent Developer

Builds an agentic application (LangChain, LlamaIndex, Vercel AI SDK, OpenAI Agents, Anthropic, custom). Wants their agent to be able to act on real user data without becoming an integrations company themselves.

**Job-to-be-done:** "Give my agent the ability to read and write Gmail, Calendar, Slack, HubSpot in under an hour, with end-user consent flows handled."

### 5.2 Secondary: End User (the person whose accounts the agent uses)

A human who grants the agent permission to act on their behalf. Cares about: trust, transparency, revocation, scope clarity.

**Job-to-be-done:** "Let this agent help me without giving it the keys to my whole digital life."

### 5.3 Tertiary: Platform / Security Lead

The person at the developer's company who decides whether Verbindo is safe to depend on. Cares about: data residency, audit, SOC2 trajectory, key management.

---

## 6. Core Use Cases

### 6.1 Agent discovers a tool it needs

> Agent (mid-conversation): "I should send a follow-up email."
> Agent lists tools from Verbindo MCP → sees `gmail.send_email` with `connection_required: true`.

### 6.2 Agent triggers a hosted connection flow

> Agent calls `verbindo.create_connection(provider="gmail")` → receives `hosted_connect_url`.
> Agent surfaces the URL to the human: "Connect your Gmail here."
> Human completes OAuth in a Verbindo-hosted page.
> Connection transitions to `active`. Agent resumes.

### 6.3 Agent executes an action

> Agent calls `gmail.send_email(...)` via MCP.
> Verbindo: resolves token → executes → returns normalized result → logs the call.

### 6.4 End user revokes

> End user visits a Verbindo connections page (or developer's UI proxying it) → revokes Gmail.
> All subsequent agent calls return `connection_revoked`. Agent recovers gracefully.

### 6.5 Developer reviews what their agent did

> Developer opens the Verbindo dashboard → filters by user → sees every action the agent took, with inputs, outputs, and timestamps.

---

## 7. Product Surface

### 7.1 The Verbindo MCP Server

The primary integration point. Exposes:

| MCP capability       | Purpose                                                        |
|----------------------|----------------------------------------------------------------|
| `list_tools`         | Enumerate available actions across all providers               |
| Tool schemas         | Typed input/output per action (JSON Schema)                    |
| `auth_status`        | Per-tool / per-provider connection state                       |
| `create_connection`  | Returns hosted OAuth URL                                       |
| Action invocation    | Execute any listed tool                                        |
| Capability metadata  | Required scopes, risk class, idempotency hints                 |

Agents do not need a Verbindo SDK. They speak MCP.

### 7.2 The Verbindo REST API

A thinner control-plane API for developer-side operations that don't belong in the agent loop:

- `POST /v1/connections` — create a connection on behalf of an end user
- `GET /v1/connections/:id` — status
- `POST /v1/connections/:id/revoke`
- `GET /v1/executions` — paginated log
- `GET /v1/providers` — supported providers + scopes
- `POST /v1/end-users` — create/identify an end user

Auth: API key per Verbindo project, scoped to a workspace.

### 7.3 Verbindo Dashboard (web)

For the developer:

- API keys, projects
- Provider catalog & scope configuration
- End-user list, per-user connection state
- Execution log viewer with filtering
- Audit log download

For v1, the end-user-facing surface is limited to the hosted connect page and a hosted revocation page.

### 7.4 Hosted Connect Page

The default UI shown at `hosted_connect_url`. Per request includes:

- Provider branding
- Requested scopes, in human-readable form
- The developer's app name + logo
- Continue / cancel
- Post-success message + return URL

White-label customization is v2.

---

## 8. Architecture (v1)

### 8.1 Verbindo Core

Backend services:

- **OAuth Orchestrator** — per-provider OAuth 2.0 / OIDC flows
- **Token Vault** — encrypted at rest (envelope encryption with KMS), per-tenant DEKs, never returned to agents
- **Provider Abstraction Layer** — one module per provider, normalizing auth, schemas, errors, pagination
- **Execution Engine** — invokes provider APIs, applies retries, normalizes errors
- **Audit & Logs** — append-only execution log, queryable
- **Webhook Inbox** — receives provider webhooks (for revocation, scope changes); v1 limited to revocation handling

### 8.2 Verbindo MCP Server

A stateless front-end that:

- Authenticates the agent (via project API key, scoped by end-user identity)
- Resolves the agent's view of available tools based on the end user's connections
- Forwards action calls to the Execution Engine
- Returns connection prompts when a tool requires auth

### 8.3 Data Model (high level)

```
Workspace
  └── Project (API key scope)
       └── EndUser (the human whose accounts are connected)
            └── Connection (one per provider per end user)
                 ├── Tokens (vaulted)
                 ├── Scopes
                 ├── Status (pending | active | expired | revoked | error)
                 └── Executions[]
```

### 8.4 Agent Flow (sequence)

```
1. Agent → MCP: list_tools (end_user_id=U)
2. MCP → Agent: [gmail.send_email (connection_required=true), …]
3. Agent → MCP: create_connection(provider=gmail, end_user_id=U)
4. MCP → Agent: { hosted_connect_url: "https://verbindo.ai/c/abc123" }
5. Agent → Human: "Please connect Gmail: <url>"
6. Human → Verbindo hosted page → OAuth provider → back
7. MCP (next call) → Agent: auth_status=active
8. Agent → MCP: gmail.send_email(to=…, body=…)
9. MCP → Execution Engine → Gmail API → result
10. MCP → Agent: normalized result
11. Audit log written
```

---

## 9. Functional Requirements

### 9.1 Connections

- **F-CON-1** A connection is uniquely identified by (project, end_user, provider).
- **F-CON-2** `create_connection` returns a single-use hosted URL with a 15-minute TTL.
- **F-CON-3** Connections expose a status: `pending | active | expired | revoked | error`.
- **F-CON-4** Connections auto-refresh tokens before expiry where the provider supports it.
- **F-CON-5** Connections can be revoked via API, dashboard, or provider-side revocation webhook.

### 9.2 Tool Discovery

- **F-TOOL-1** The MCP server lists tools for which the end user has at least one active connection, **plus** tools that can be unlocked by initiating a connection.
- **F-TOOL-2** Each tool exposes a typed JSON Schema for input and output.
- **F-TOOL-3** Each tool exposes a `risk_class` (read / write / destructive).
- **F-TOOL-4** Each tool exposes `required_scopes` so the agent can reason about consent.

### 9.3 Execution

- **F-EXE-1** Every action call writes a structured execution record (request, response, latency, error).
- **F-EXE-2** Idempotency: actions support a client-provided idempotency key.
- **F-EXE-3** Retries: transient provider errors retry with exponential backoff, up to a configurable cap; non-retryable errors surface immediately.
- **F-EXE-4** Errors are returned in a unified shape: `{ code, message, retryable, provider_error }`.

### 9.4 Permissions & Safety

- **F-SEC-1** Scopes are minimized per tool: requesting `gmail.send_email` requests only send scope, not full mailbox.
- **F-SEC-2** Per-project policies can restrict which tool risk classes an agent may invoke.
- **F-SEC-3** `destructive` actions can be gated behind a human-confirm step (returns a confirmation token the agent must pass on the second call). v1: configurable per project.
- **F-SEC-4** Rate limits per (project, end_user, tool) are enforced.
- **F-SEC-5** Tokens are never returned to the agent or the developer's runtime.

### 9.5 Observability

- **F-OBS-1** Execution log is searchable by end_user, provider, tool, status, time range.
- **F-OBS-2** Logs retain inputs/outputs for 30 days by default (configurable; redaction rules for PII fields per provider).
- **F-OBS-3** A workspace-level audit log captures admin actions (key creation, scope changes, revocations).

---

## 10. Non-Functional Requirements

| Area              | Requirement                                                                 |
|-------------------|-----------------------------------------------------------------------------|
| Latency           | p95 < 400ms overhead on top of provider response for action execution       |
| Availability      | 99.9% for MCP + REST API in v1; 99.95% target post-GA                       |
| Security          | Envelope encryption for tokens, KMS-backed, per-tenant DEK; SOC2 Type I by GA |
| Data residency    | EU-region option at GA                                                      |
| Throughput        | 100 RPS per project sustained in v1                                         |
| Token vault       | No plaintext token egress; access logged and alertable                      |

---

## 11. Security Model (v1)

Security is not a feature — it is the product.

| Capability             | What it does                                                               | v1 |
|------------------------|----------------------------------------------------------------------------|----|
| Token vault            | Provider tokens encrypted at rest with per-tenant DEKs                     | ✅ |
| Scope minimization     | Each tool requests only the scopes it needs                                | ✅ |
| Project policies       | Project owner restricts allowed tools / risk classes                       | ✅ |
| Rate limits            | Per (project, end_user, tool) ceilings; protects against runaway agents    | ✅ |
| Audit logs             | Append-only record of admin + execution events                             | ✅ |
| Revocation             | End user can revoke; provider revocation webhooks propagate                | ✅ |
| Destructive-action gate | Two-call confirm pattern for destructive tools                            | ✅ |
| Execution simulation   | Dry-run mode that returns shaped fake responses                            | 🟡 (read-only providers in v1) |
| Approval layers (UI)   | Human-in-the-loop approval queue with UI                                   | 🔜 v2 |
| Fine-grained tool ACLs | Per-end-user tool permissions beyond provider scopes                       | 🔜 v2 |

---

## 12. v1 Provider Catalog

v1 ships with five providers chosen for agent-usefulness × OAuth simplicity × demand:

1. **Gmail** — read, send, search, label
2. **Google Calendar** — list, create, update, delete events
3. **Slack** — post message, read channel, search
4. **HubSpot** — contacts CRUD, deals CRUD, notes
5. **Notion** — search, read page, create page, update page

Selection criteria for later providers: (a) request volume from developers, (b) stable OAuth, (c) at least one high-value write action that justifies an agent-native abstraction.

---

## 13. Developer Experience

The end-to-end "first useful agent action" target is **under 15 minutes** for a developer who has never used Verbindo.

### 13.1 Quickstart

```bash
# 1. Create a project, get an API key (dashboard)

# 2. From your agent, point MCP at Verbindo
#    mcp.add_server("https://mcp.verbindo.ai", api_key=VERBINDO_KEY, end_user_id="user_123")

# 3. (Optional) Pre-create a connection from your backend
curl https://api.verbindo.ai/v1/connections \
  -H "Authorization: Bearer $VERBINDO_KEY" \
  -d '{ "end_user_id": "user_123", "provider": "gmail" }'
# => { "hosted_connect_url": "https://verbindo.ai/c/abc123", "status": "pending" }
```

### 13.2 Agent ergonomics

The agent calls tools by name; Verbindo handles the rest. The only Verbindo-specific concept the agent needs to know is `create_connection` and the `connection_required` flag.

---

## 14. Pricing Model (directional, not committed)

- Free tier: 1 project, 100 end users, 1k actions/month
- Starter: per-MAU pricing on connected end users
- Growth: per-MAU + per-action overage
- Enterprise: SSO, audit export, data residency, custom SLAs

Pricing is not a v1 ship requirement; it gates GA.

---

## 15. Success Metrics

### 15.1 Activation
- **Time-to-first-action**: median minutes from API key creation to first successful action execution. Target: < 15 min.
- **Connection-success rate**: % of `create_connection` calls that reach `active`. Target: > 80%.

### 15.2 Engagement
- **Actions per active end user per week**. Target by month 3: > 20.
- **Providers per end user**. Target by month 3: > 1.5.

### 15.3 Reliability
- **Action success rate** (excluding 4xx from agent input). Target: > 99%.
- **MCP p95 overhead latency**. Target: < 400ms.

### 15.4 Trust
- **Revocation rate** (% of connections revoked within 30 days). Watch metric — high values indicate trust failure.
- **Security incidents**. Target: zero high-severity token-exposure incidents.

---

## 16. Risks & Mitigations

| Risk                                                                  | Mitigation                                                                                    |
|----------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|
| Agents performing destructive actions without consent                 | Destructive-action gate with confirm-token; risk classes; project policies                    |
| Provider OAuth app limits (Google verification, Slack distribution)   | Begin verification early; offer "bring your own OAuth app" path for enterprise                |
| MCP spec churn                                                        | Pin to versioned spec; abstract MCP surface from internal execution engine                    |
| Token leakage                                                         | Vault with per-tenant DEKs; never expose tokens to agents; pen-test before GA                 |
| Competitors entering the category (Pipedream Connect, Composio, Arcade) | Differentiate on agent-native UX, MCP-first, and security depth, not provider count          |
| Provider terms-of-service                                             | Per-provider legal review before catalog inclusion                                            |
| Agent looping / runaway costs                                         | Per-end-user / per-tool rate limits; circuit breakers; per-project budgets                    |

---

## 17. Open Questions

1. **End-user identity model.** Do developers pass us their own user IDs (opaque), or do we offer a Verbindo-issued end-user identity? v1 assumes opaque, but this affects portability.
2. **Multi-account per provider.** Should one end user be able to connect two Gmail accounts? Useful but adds UX and disambiguation complexity. Likely v2.
3. **Webhook delivery to the developer.** Many providers emit events the agent might want to react to. Where does that surface — REST callback, MCP server-sent event, both? v1 = none, but architecture must permit.
4. **Pricing unit.** Per-action vs. per-connected-end-user vs. hybrid. Affects how aggressively we cache and batch.
5. **"Bring your own OAuth app"** for enterprises that need the consent screen to say *their* brand name. Likely needed before mid-market sales but not v1.
6. **MCP transport.** stdio vs. HTTP+SSE vs. streamable HTTP — confirm with target agent frameworks before locking the v1 surface.

---

## 18. Milestones

| Milestone                            | Scope                                                                                         | Target  |
|--------------------------------------|-----------------------------------------------------------------------------------------------|---------|
| **M0 — Internal prototype**          | One provider (Gmail), hosted OAuth, single action, no MCP                                     | + 4 wk  |
| **M1 — MCP server alpha**            | MCP exposing 2 providers (Gmail + Calendar); connection lifecycle; basic logs                 | + 8 wk  |
| **M2 — Private beta**                | 5 providers; dashboard; rate limits; revocation; destructive-action gate                      | + 14 wk |
| **M3 — v1 public**                   | NFRs met; SOC2 Type I in progress; pricing; docs                                              | + 20 wk |
| **M4 — GA**                          | SOC2 Type I; EU residency; SLA; support tier                                                  | + 32 wk |

---

## 19. Strategic Positioning

For the developer pitch:

> *"Add 'my agent can use Gmail, Slack and HubSpot' to your product with one MCP, one API key, and one connect flow."*

For the category-creation pitch:

> *"Verbindo is the auth, permission, execution, and observability layer for AI agents — the agent-native equivalent of what Stripe is for payments and Auth0 is for human login."*

The wedge is **agent-native UX**, not provider count. Verbindo wins if it is the most obvious, the safest, and the most ergonomic way for an agent to *do something on the internet on a user's behalf*.

---

## 20. Appendix: v1 Scope Cut-line (one screen)

**In:**
- Hosted OAuth (5 providers)
- MCP server (tool discovery + execution + connection prompts)
- REST control-plane API
- Token vault + per-tenant encryption
- Execution + audit logs
- Rate limits + risk classes + destructive-action gate
- Revocation
- Developer dashboard

**Out (v2+):**
- Custom connector SDK
- White-label hosted UI
- Approval-queue UI
- Webhooks → agent
- Multi-account per provider
- Dry-run for write actions
- Fine-grained per-end-user tool ACLs beyond provider scopes
- Workflow / chaining engine
