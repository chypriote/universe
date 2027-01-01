# 1. The Sorter and the Critique run through Claude Code on the PC

Date: 2026-12-11. Decided by Nico.

Loupe calls Claude Code in print mode (`claude -p`) on the Owner's PC for both AI steps, with the Owner's Claude plan login. There is no API key and no money cost; the calls count against the plan's usage limits. The Sorter uses Haiku (quick, one call per Group). The Critique uses Sonnet (one Photo the Owner chooses). Both ask for a JSON schema (`--json-schema`) and read the answer from `structured_output`. The prompts are files in the repo.

A test on 2026-12-11 (one small JPEG, `--allowedTools Read`, Haiku) returned a valid answer in 12 s. Claude Code adds its own context to each call, so one call uses more of the plan than a bare API call. If the plan limit stops a run, the Photos without a result stay without one until the Owner starts it again.

## Considered options

- **Anthropic API with a key**: fewer tokens per call and the Batch API, but it costs money (about $0.06 to $1.70 per Batch) and needs a key on the PC.
- **Cloudflare Workers AI free tier**: one Batch fits in a free day on a small vision model only, with no JSON mode for vision models.
- **A local model (Ollama)**: free and offline, but needs about 8 GB of VRAM and gives a weaker critique.
