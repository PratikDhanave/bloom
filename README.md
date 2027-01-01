<div align="center">

# Bodhyanga

**A governed multi-agent platform for medical sequential diagnosis and value-based care — in Go.**

[![CI](https://github.com/PratikDhanave/bodhyanga/actions/workflows/ci.yml/badge.svg)](https://github.com/PratikDhanave/bodhyanga/actions/workflows/ci.yml)
[![Go](https://img.shields.io/badge/Go-1.27-00ADD8?logo=go&logoColor=white)](go.mod)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Architecture: MARA](https://img.shields.io/badge/architecture-MARA-6E4AFF)](https://microsoft.github.io/multi-agent-reference-architecture/)
[![Status: research reference](https://img.shields.io/badge/status-research%20reference-orange)](#-research-use-only)

*Bodhyanga* (Sanskrit *bodhyaṅga* — factors of awakening, insight) implements Microsoft's
[Multi-Agent Reference Architecture (MARA)](https://microsoft.github.io/multi-agent-reference-architecture/)
as a virtual physician panel — inspired by [MAI-DxO](https://microsoft.ai/news/the-path-to-medical-superintelligence/)
and the Sequential Diagnosis Benchmark — plus a care-services layer, all on one in-process message bus.

</div>

---

## ⚠️ Research use only

**Bodhyanga is a research and engineering reference. It is not a medical device and is not approved for clinical use.**

- Do **not** use it for real patient care, triage, treatment, or billing.
- Agents use **simulated / rule-based** inference; all clinical thresholds are **illustrative**, not guidelines.
- HIPAA, FDA, and ONC alignment described in the docs is **architectural guidance** — the code is not certified, audited, or under a Business Associate Agreement.
- All bundled patient data is **synthetic**.

---

## Why Bodhyanga

| Feature | Description |
|---------|-------------|
| **MARA, done properly** | Agents never call each other directly; they emit typed `Message`s routed by a central orchestrator and gated by governance policies *before* any agent sees them. |
| **Cost-aware diagnosis** | Every test carries a virtual price; a Cost Guardian enforces a per-case budget, reproducing the MAI-DxO accuracy-vs-cost tradeoff. |
| **Fail-closed human oversight** | A HITL gate holds clinical decisions for clinician approval; nothing auto-finalizes past it (21 CFR §3060 criterion 4). |
| **Auditable by construction** | Every hop is an append-only audit event; telemetry carries `sha256(caseID)`, never raw PHI. Merkle chain-hash + RFC 3161 timestamping for tamper-evidence. |
| **LLM-agnostic** | One `llm.Client` interface; swap Anthropic, OpenAI, Ollama, or kronk at startup, with deterministic rule-based fallback so a case always finalizes. |
| **Stdlib-first** | HTTP API, WebSocket HITL hub, and an embedded Vue/React clinician console with no heavyweight dependencies in the default build. |
| **Regulatory-grade compliance** | 21 CFR Part 11 e-signatures, 42 CFR Part 2 consent, HIPAA minimum necessary, GDPR Article 22 ready. |

---

## Architecture

```
Clients → orchestrator → in-process bus → specialized agents
                     ↓
            governance + HITL + append-only audit log
```

<div align="center">
  <a href="docs/diagrams/platform.architecture.html"><img src="docs/diagrams/platform.architecture.svg" alt="Bodhyanga platform architecture (MARA)" width="820"/></a>
</div>

> A message is published → the orchestrator routes it to the right agent → the agent returns zero or more messages → governance gates each hop → the workflow continues until a terminal agent decides it is done.

**14 interactive diagrams** (pan/zoom, light/dark) cover every flow — see the [**architecture gallery**](docs/architecture-diagrams.md) and [`docs/architecture.md`](docs/architecture.md).

---

## Quick Start

### Clinician Console (zero external dependencies)

```bash
git clone https://github.com/PratikDhanave/bodhyanga.git && cd bodhyanga
make care DIAGNOSTICIAN=rule      # HTTP API + embedded SPA on :8088
open http://localhost:8088/ui/    # log in: clinician@hospital.org / clinic123
```

Open **Case Runner**, pick the `demo-case-001` fixture, and watch the diagnostic pipeline stream live.

> Demo credentials are seeded only for this research build (with a startup warning); set `BODHYANGA_DEMO_USERS=0` to seed none. **Go 1.27** is the only hard requirement; Docker is needed only for the container-backed test suite. Full walkthrough: [`docs/setup.md`](docs/setup.md).

### Other Entry Points

```bash
make demo                         # sequential-diagnosis walkthrough (MAI-DxO / SD-Bench style)
make caredemo                     # care services: CDM, TCM, panel, virtual office
make bench                        # SD-Bench runner — accuracy / cost table across fixtures
make bench -plot=pareto.svg       # export Pareto frontier plot (SVG/PNG)
make test                         # full suite (spins up Postgres via testcontainers)
docker compose up                 # full local stack (Postgres, Ollama, Prometheus, Grafana, Tempo, Loki)
```

---

## Features

| Area | Capabilities |
|------|-------------|
| **Diagnostic Panel** | 17+ agents: intake → RPM monitor → questioner → test planner → cost guardian → diagnostician → reasoning verifier, plus 6 specialist agents (cardiologist, radiologist, infectious disease, pharmacist, neurologist, nephrologist) |
| **Care Services** | CDM, TCM, panel management, virtual office (pre-visit prep, inbox triage, refills, prior auth), engagement, readmission tracking |
| **Governance** | OPA Rego policies, per-tenant rate limits, break-glass, 42 CFR Part 2 consent, AgentMesh kill-switch, prompt-injection gate, **minimum necessary field allowlisting** |
| **Oversight & Audit** | Fail-closed HITL queue with real-time WebSocket hub; append-only, PHI-free, Merkle-chained audit log; **RFC 3161 trusted timestamping** |
| **Interoperability** | FHIR R4, HL7 v2 (ADT/ORU/ORM), CDS Hooks, SMART on FHIR, FHIR Bulk `$export` |
| **LLM & RAG** | Provider-agnostic client (Anthropic / OpenAI / Ollama / kronk), hybrid BM25 + vector RAG, LLM-as-judge evaluation, cost accounting, prompt caching |
| **Compliance** | **21 CFR Part 11 e-signatures**, HIPAA minimum necessary, GDPR Article 22, 42 CFR Part 2, audit chain-hash |
| **Ops** | Prometheus `/metrics`, OpenTelemetry / Laminar tracing, `/healthz` + `/readyz`, Postgres RLS multi-tenancy, Helm chart |
| **Evaluation** | SD-Bench runner with Pareto frontier, **Pareto plot export (SVG/PNG)**, equity audit, drift monitoring, shadow mode, federated eval |

Rule-provider bench accuracy is **100%** across the synthetic SD-Bench fixtures (8/8 cases).

---

## New in Phase 9/10 (Compliance & Evaluation)

### RFC 3161 Trusted Timestamping (`pkg/audit/timestamp.go`)
Cryptographic proof that audit data existed at a specific time via Time Stamping Authority (TSA).
- Free TSAs: DigiCert, Starfield, Comodo
- Integrates with existing Merkle chain-hash audit log
- Non-repudiation for clinical audit events

### 21 CFR Part 11 Electronic Signatures (`pkg/audit/esignature.go`)
Compliant e-signatures for clinical trial deployments.
- ECDSA P-256 keys with self-signed certificates
- Linked to signed records with SHA-256 hashes
- RFC 3161 timestamping built-in
- Maps HITL review decisions → signature types (approve/reject/modify/review)

### Pareto Plot Export (`cmd/bench/plot.go`)
Visualize the accuracy-vs-cost tradeoff frontier.
```bash
make bench -plot=pareto.svg    # SVG output
make bench -plot=pareto.png    # PNG (requires external converter)
```
- Grid, axes, legend, provider color coding
- Dashed Pareto frontier line connecting providers by cost
- Provider colors: rule (blue), ollama (pink), anthropic (orange), openai (red), kronk (green)

---

## Documentation

| Guide | Description |
|-------|-------------|
| [`docs/setup.md`](docs/setup.md) | Install, run, configure |
| [`docs/architecture.md`](docs/architecture.md) · [gallery](docs/architecture-diagrams.md) | MARA design + 14 interactive diagrams |
| [`docs/api.md`](docs/api.md) | HTTP API reference (`cmd/care`) |
| [`docs/agents.md`](docs/agents.md) · [`docs/data-model.md`](docs/data-model.md) | Agent registry + clinical message/domain model |
| [`docs/governance.md`](docs/governance.md) · [`docs/evaluation.md`](docs/evaluation.md) | Policies & safety · SD-Bench evaluation |
| [`docs/healthcare-standards.md`](docs/healthcare-standards.md) · [`docs/compliance.md`](docs/compliance.md) | FHIR/HL7/CDS · HIPAA & regulatory posture |
| [`docs/operations.md`](docs/operations.md) · [`docs/deployment.md`](docs/deployment.md) | Observability, audit · Docker/K8s |
| [**`MANUAL.md`**](MANUAL.md) | Complete single-page reference (everything, in depth) |

---

## Repository Layout

```
cmd/        CLI binaries — care (HTTP API + SPA), demo, caredemo, bench, evals, …
pkg/        36 library packages — agent, orchestration, comm (bus), governance,
            audit, hitl, llm, knowledge (RAG), fhir, hl7v2, phi, observability, …
agents/     agent definitions (diagnostic + care services)
data/       synthetic case fixtures + knowledge corpus
db/         SQL migrations
docs/       guides + diagrams
zarf/       Docker Compose + Helm/Kubernetes manifests
maf/        nested module: MARA pipeline on Microsoft Agent Framework (Go)
```

---

## Contributing

Contributions are welcome — see [`CONTRIBUTING.md`](CONTRIBUTING.md) for the workflow, design rules, and how to add an agent, policy, or condition. CI enforces `go vet`, `go test -race`, an 85% coverage gate on `pkg/`, `govulncheck`, and the frontend build. Please also read the [Code of Conduct](CODE_OF_CONDUCT.md).

---

## Security

Report vulnerabilities via GitHub's private advisory flow — see [`SECURITY.md`](SECURITY.md). API keys belong only in a gitignored `.env`; never commit secrets or real PHI.

---

## License

[Apache License 2.0](LICENSE) — see [`NOTICE`](NOTICE). Changes are tracked in [`CHANGELOG.md`](CHANGELOG.md).

> **Not a medical device. Not clinical software. Research and education only.**