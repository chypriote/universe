# AI photo critique: provider facts

Date: 2026-12-11

Scope: facts only, no design decisions. The app sends one photo to an AI model. The model returns a score (1 to 10) and text on overall impact, composition and originality.

## Source quality: read this first

Only `platform.claude.com` was reachable from the research session. These hosts did not resolve (DNS error, blocked by the network allow-list): `developers.cloudflare.com`, `ai.google.dev`, `platform.openai.com`, `developers.openai.com`, `ollama.com`, `privacy.claude.com`.

- Option (b) Anthropic: confirmed from primary pages. Read on 2026-12-11.
- Options (a), (c), (d), (e): no primary page could be fetched. Facts come from web-search summaries. Each is marked "unconfirmed" unless stated. Someone must re-check them on the official pages once those hosts are allowed.

## Short answer

- Only Cloudflare Workers AI (10,000 Neurons per day) and Gemini (free tier) have a free allowance. Anthropic has no free tier. OpenAI free tier: unconfirmed.
- Anthropic, 150 photos: about 300k input tokens and 60k output tokens. This costs about $0.06 (Haiku 5.5), $1.20 (Sonnet 5.5) or $2.40 (Opus 5.5). The Batch API halves these prices. See the assumptions below.
- Anthropic has no free tier. The minimum credit purchase is $5.
- Anthropic returns schema-checked JSON through `output_config.format` (`json_schema`). It also supports strict tool use. Both are documented and stable.
- Anthropic does not keep prompts or outputs by default on Haiku 5.5, Sonnet 5.5 and Opus 5.5. It never trains on retained data without permission. Fable and Mythos models need 30-day retention. The Batch API keeps data 29 days.
- Anthropic image advice: resize the long edge to about 1,280 px. That costs about 1,400 tokens per photo. Claude 4.7 and later models accept up to 2,576 px but bill up to 4,784 tokens.
- Gemini free tier: reports say free-tier prompts may be used to improve Google products. Reports on daily caps conflict (see Unconfirmed).
- Cloudflare: Neuron cost per photo for a vision model is unknown. Do not plan 150 photos on the free tier until you measure it.
- Local model (Ollama): no per-photo cost and no upload. Secondary sources give 8 GB of VRAM as a workable floor for a 7B to 8B vision model. This is unconfirmed.
- Time per photo: no provider documents a figure for this task. All values are unknown until measured.

## Comparison table

| Option | Cost, 150 photos (one run) | Free limit | Max image / resize advice | Structured JSON | Data use, free tier | Data use, paid tier |
|---|---|---|---|---|---|---|
| (a) Cloudflare Workers AI | Unknown (Neurons per photo not found) | 10,000 Neurons per day (unconfirmed, search summary) | Unconfirmed | Unconfirmed | Unconfirmed | Unconfirmed |
| (b) Anthropic API | $0.06 (Haiku 5.5), $1.20 (Sonnet 5.5), $2.40 (Opus 5.5); half with Batch | None | 8000x8000 px, 10 MB base64; resize to about 1,280 px long edge | Yes: `output_config.format` json_schema, strict tool use | No free tier | Not kept by default; no training on retained data |
| (c) Gemini API | $0 if inside free tier; paid price unconfirmed | Yes, limits unconfirmed and conflicting | Unconfirmed | Unconfirmed (not covered by sources) | May be used to improve Google products (unconfirmed) | Unconfirmed |
| (d) OpenAI API | Unconfirmed | Unconfirmed | Tile token rules (unconfirmed summary) | Unconfirmed | Unconfirmed | Unconfirmed |
| (e) Local, Ollama | $0 per photo; electricity only | Not applicable | Model dependent | Unconfirmed | Photos stay on the PC (by design, no upload) | Same |

## Assumptions for cost estimates

- One photo resized to a 1,280 px long edge (for example 1280x853). Token cost is about 1,430 tokens (formula below).
- Text prompt about 300 tokens. Total input about 2,000 tokens per photo (rounded up).
- Output about 400 tokens per photo (score plus three short texts).
- 150 photos: 300,000 input tokens, 60,000 output tokens.
- Month: one run of 150 photos per month, unless stated. Multiply for more runs. Costs are linear.

## (a) Cloudflare Workers AI, free tier

Status: unconfirmed. The official page could not be fetched.

- Free allocation: 10,000 Neurons per day. It resets at 00:00 UTC. Paid use is $0.011 per 1,000 Neurons above the allocation (Workers Paid plan). Source: search summary of the official pricing page, read 2026-12-11. URL: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Neuron cost per vision photo: not found. The cost varies by model. No estimate for 150 photos is possible.
- Cloudflare said it plans to move to unit-based pricing. Another docs entry says Neurons stay. The figures can change. Source: https://blog.cloudflare.com/workers-ai-bigger-better-faster/ and https://developers.cloudflare.com/changelog/2025-02-20-updated-pricing-docs (search summaries, 2026-12-11).
- Image limits, structured JSON support, time per photo and data use: not found. All unconfirmed.
- Limit that matters for 150 photos: the daily 10,000-Neuron cap. A run that exceeds it would stop or bill, depending on plan. Unconfirmed behavior.

## (b) Anthropic API

Status: confirmed. Read 2026-12-11.

Models and prices (per million tokens, input / output). Source: https://platform.claude.com/docs/en/about-claude/pricing

| Model | Input | Output | Batch input / output |
|---|---|---|---|
| Claude Haiku 5.5 (prompt up to 100k tokens) | $0.10 | $0.50 | $0.05 / $0.25 |
| Claude Sonnet 5.5 | $2 | $10 | $1 / $5 |
| Claude Opus 5.5 | $4 | $20 | $2 / $10 |
| Claude Haiku 4.5 | $1 | $5 | $0.50 / $2.50 |

Vision support: the vision page lists Haiku 5.5, Sonnet 5.5, Opus 5.5, Haiku 4.5 and others. Source: https://platform.claude.com/docs/en/build-with-claude/vision

Cost for 150 photos (assumptions above: 300k input, 60k output):
- Haiku 5.5: 0.3 x $0.10 + 0.06 x $0.50 = $0.06. Batch: $0.03.
- Sonnet 5.5: 0.3 x $2 + 0.06 x $10 = $1.20. Batch: $0.60.
- Opus 5.5: 0.3 x $4 + 0.06 x $20 = $2.40. Batch: $1.20.
- Per month with one run: the same figures.
- No free tier and no free credits for new accounts. Minimum credit purchase: $5. Source: pricing page, FAQ.

Image size and resize (source: vision page):
- Maximum 8000x8000 px per image. Maximum 10 MB (base64) per image on the Claude API.
- If one request holds more than 20 images, a stricter per-image limit applies. Keep each image under 3,000 px, or send 20 or fewer images per request.
- Token cost: ceil(width / 28) x ceil(height / 28) tokens. Claude 4.7 and later models use the high-resolution tier (long edge 2,576 px, up to 4,784 tokens). Other models use the standard tier (long edge 1,568 px, up to 1,568 tokens).
- Examples from the page: 1000x1000 px = 1,296 tokens. 1920x1080 px = 2,691 tokens on the high-resolution tier. 3840x2160 px = 4,784 tokens.
- The page advises resizing before upload to cut cost and latency.
- Computed from the formula: 1280x853 px = 46 x 31 = 1,426 tokens.

Structured JSON (source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs):
- Use `output_config.format` with `type: "json_schema"` and a `schema`. Set `additionalProperties: false` on objects.
- Supported on Haiku 5.5, Sonnet 5.5, Opus 5.5 and others. Marked stable.
- `minimum` and `maximum` are not enforced by the API. A score range of 1 to 10 must be checked in your code or described in the field text.
- First request with a new schema is slower (grammar compile). The grammar cache lasts 24 hours from last use.
- Strict tool use (`strict: true`) is a separate feature that uses the same grammar pipeline.

Time per photo: not documented. Unknown. The page https://platform.claude.com/docs/en/build-with-claude/fast-mode lists fast mode for Fable 5.2, Mythos 5.2, Opus 5.5 and Opus 5 only (price: Opus 5.5 $8 / $40 per MTok). Per-photo time was not measured.

Data use (source: https://platform.claude.com/docs/en/manage-claude/api-and-data-retention):
- There is one API tier for data use. No free tier exists.
- "Retained data is never used for model training without your express permission."
- "Conversation content (your prompts and Claude's outputs) is not retained by default"; the exception is Covered Models (Fable and Mythos), which need 30-day retention.
- Batch API: 29-day retention. Files API: kept until you delete the file.
- Flagged content or legal holds: Anthropic may keep inputs and outputs up to 2 years.
- Zero data retention is available on request through sales.
- The consumer data policy on privacy.claude.com could not be fetched. It does not apply to API use.

Limits for 150 photos (source: https://platform.claude.com/docs/en/api/rate-limits):
- Start tier: Haiku 5.5 and Sonnet 5.5 each allow 4,000 requests per minute, 2,000,000 input tokens per minute, 400,000 output tokens per minute. A run of 150 photos (300k input tokens) fits.
- New organizations "may start in the Evaluation tier" with lower limits. The Evaluation numbers are not on the page. Unconfirmed.
- Ramp limits: a sudden burst can cause HTTP 429 even under the limits. Anthropic advises starting bulk jobs at a low rate and spreading requests evenly.
- Monthly spend cap: $500 on the Start tier.
- Batch API limits (Start): 1,000 requests per minute, 100,000 requests per batch. The Batch API has no ramp limits.

## (c) Google Gemini API, free tier

Status: unconfirmed. `ai.google.dev` could not be fetched. Sources are third-party summaries from a web search, read 2026-12-11. Official page to check: https://ai.google.dev/gemini-api/docs/pricing

- Free tier: several third-party sources say Flash-Lite models (3.5 and 3.1) are free of charge. One says it covers Flash and Flash-Lite only.
- Paid prices reported by third parties: Gemini 3.5 Flash-Lite $0.30 input and $2.50 output per MTok; Gemini 3.1 Flash-Lite $0.25 and $1.50. Source: https://www.requesty.ai/blog/gemini-api-pricing and https://www.metacto.com/blogs/the-true-cost-of-google-gemini-a-guide-to-api-pricing-and-integration. Unconfirmed.
- Reported free limits conflict: one source says 15 requests per minute, 250,000 tokens per minute, 500 requests per day (3.5 and 3.1 Flash-Lite). Another source title says "20 Requests a Day on Gemini 3.8 Flash". See https://imisofts.com/blog/gemini-api-free-tier-limits/ and https://klymentiev.com/blog/gemini-api-free-tier. Limits are per project. Daily quotas reset at midnight Pacific time. Unconfirmed.
- Data use: sources say free-tier prompts and responses may be used to improve Google products, and human reviewers may read them. Paid-tier policy: not found. Unconfirmed.
- Cost for 150 photos: $0 if the run stays inside the free quota. The paid cost was not computed because image token cost is unconfirmed.
- Image size, resize advice, structured JSON and time per photo: not found. All unconfirmed.

## (d) OpenAI API

Status: unconfirmed. `platform.openai.com` and `developers.openai.com` could not be fetched. Official page to check: https://developers.openai.com/api/docs/guides/images-vision

- Image token rule (from a search summary of the official vision guide): images convert to input tokens by tiles. gpt-4o and gpt-4.1 use 85 base tokens plus 170 per tile. gpt-5 uses 70 base plus 140 per tile. Unconfirmed.
- Prices: third-party aggregators list gpt-4o at $2.50 input and $10 output per MTok and gpt-4.1 at $2 and $8. These sources conflict with each other and were not checked against OpenAI. Unconfirmed. Current vision-capable model names and prices on 2026-12-11: not found.
- Free tier, rate limits, image byte limit, structured outputs, time per photo and data use (free and paid): not found. All unconfirmed.

## (e) Local vision model on Windows (Ollama or similar)

Status: unconfirmed. `ollama.com` could not be fetched. Sources are third-party guides from a web search, read 2026-12-11.

- Cost: no per-photo fee. Electricity only. Photos stay on the PC when the model runs locally (a property of local use; no policy page applies).
- Models named in the sources: Qwen3-VL (2B, 4B, 8B and larger) and Gemma 3 (4B, 12B, 27B).
- Memory (third-party figures, unconfirmed):
  - Qwen3-VL 4B: file about 3.3 GB at Q4_K_M. Minimum 6 GB VRAM, comfortable at 8 GB. Source: https://codersera.com/blog/qwen3-vl-4b-vs-qwen3-vl-8b-benchmarks-vram-guide/
  - Qwen3-VL 8B: suggested for 8 GB GPUs. Source: https://bestllmfor.com/guide/qwen3-vl-vision-local-ollama/
  - Gemma 3: 4B about 2.6 GB, 12B about 6.6 GB, 27B about 14.1 GB (needs 16 GB or more VRAM). Source: https://docs.photoprism.app/developer-guide/vision/model-comparison/
  - One guide advises adding 1 to 2 GB to the file size for the vision projector, image tokens and KV cache. Source: https://localllm.in/blog/ollama-vram-requirements-for-local-llms
- Structured JSON: not documented in the sources. A benchmark note says to check JSON validity separately for each model. Source: https://huggingface.co/AbstractPhil/qwen-benchmark
- Image size and time per photo: not found. Unknown until measured on the target GPU.
- Limits for 150 photos: no rate limit or daily cap. The run time depends on the GPU.

## Unconfirmed

Items marked unconfirmed need a check on the primary page.

1. Cloudflare: Neuron cost per vision photo, list of free-tier vision models, image limits, JSON support, data use. Page: https://developers.cloudflare.com/workers-ai/platform/pricing/ and the model pages.
2. Cloudflare: the 10,000 Neurons per day and $0.011 per 1,000 Neurons figures come from a search summary, not a page read.
3. Gemini: free-tier model list, rate limits (sources conflict), image token cost, image size limits, JSON mode or response schema, free and paid data-use text. Pages: https://ai.google.dev/gemini-api/docs/pricing, rate limits page, https://ai.google.dev/gemini-api/terms.
4. Gemini: paid prices come from third-party blogs only.
5. OpenAI: current vision models, prices, free tier, image byte limit, Structured Outputs, rate limits, and data-controls text for the API. Pages: https://platform.openai.com/docs/pricing, the vision guide, the data-controls guide.
6. Ollama: official model sizes, vision model list, structured output (`format` parameter) and GPU memory. All numbers above are third-party. Pages: https://ollama.com/library/qwen3-vl and the Ollama API docs.
7. Anthropic: Evaluation-tier limits (not on the rate-limit page).
8. Anthropic: time per photo for any model. Not documented.
9. Anthropic: the consumer-product training policy page (`privacy.claude.com`) was not fetched. It is out of scope for API use.
10. Time per photo for every option. No provider documents it for this task. Measure it.
