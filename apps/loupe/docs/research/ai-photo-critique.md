# AI models that can critique a photo, and their cost

Date: 2026-12-11. Research for issue chypriote/universe#521. Facts only: this note makes no choice.

All prices are in USD and were read on 2026-12-11. They change often.

How sure each fact is:

- The Anthropic pages were opened and read in full.
- The Cloudflare, Google, OpenAI, Ollama, LM Studio and Hugging Face pages could not be opened from the research session, because the session blocked those hosts. Their facts come from search-engine excerpts of the official pages and are marked **(excerpt)**. Check them on the live page before you rely on them. The excerpts sometimes disagreed with each other. Where they did, both values are given.
- **Not verified** means that no primary source was found.

## Assumptions behind the cost figures

- One photo per request. A batch is 150 photos. A month is 4 batches (600 photos).
- Each photo is resized to 1568 × 1045 px (1568 px long edge, 3:2) before upload.
- Each request has about 500 tokens of prompt text (instructions for the three criteria and the schema) and about 600 output tokens (three scores and short texts). These numbers are guesses, not measurements.
- Thinking (reasoning) tokens are billed as output tokens. The figures leave them out. Where it matters, the cost of 1,000 extra output tokens per photo is given.

## Comparison

| Option | Batch of 150 | Month (600 photos) | Free limit | Image size | Time per photo | Structured JSON | What happens to the images |
|---|---|---|---|---|---|---|---|
| Cloudflare Workers AI | $0 if the day stays under 10,000 neurons. Estimate: about 6,900 neurons on Llama 3.2 11B Vision, about 14,600 on Mistral Small 3.1 | $0 if each batch fits in one day's free neurons | 10,000 neurons per day, reset at 00:00 UTC | No limit or per-image token count found | Not published | JSON Mode lists 6 text models and no vision model (excerpt) | Not used for training. Not kept after the response (excerpt) |
| Anthropic API | Haiku 5.5 $0.08, Haiku 4.5 $0.76, Sonnet 5.5 $1.69, Opus 5.5 $3.38. Batch API: half | Haiku 5.5 $0.34, Haiku 4.5 $3.04, Sonnet 5.5 $6.75, Opus 5.5 $13.51. Batch API: half | None. The smallest credit purchase is $5 | Claude 4.7 and later downscale above 2,576 px or 4,784 visual tokens. 10 MB per image | Batch API: most batches finish in under 1 hour, at most 24 h. No latency in seconds published | Yes. JSON schema output on all models, also in the Batch API | Not used for training. Batch API data kept up to 29 days. Flagged content up to 2 years |
| Google Gemini API | 3.5 Flash-Lite $0.30. 3.8 Flash $0.52 until 2026-12-31, then $1.04. Batch: half (excerpt) | $1.19, $2.08, $4.16 | Free tier exists. Google no longer publishes the limits. Third-party readings: Flash-Lite about 500 requests a day, Flash about 20 a day | About 1,120 tokens per image by default on Gemini 3 and later. Inline request up to 20 MB (excerpt) | Batch API target 24 h. Not published for single requests | Yes. `response_json_schema` (excerpt) | Free tier: used to improve Google products, and people may review it. Paid: not used. Abuse logs kept 55 days (excerpt) |
| OpenAI API | GPT-6 Luna $0.08, GPT-5.4 nano $0.19, GPT-5.4 mini $0.68, GPT-6.2 Sol $1.63, GPT-6.2 Astra $6.53. Batch: half (excerpt) | 4 × the batch figure | No free API tier found (not verified) | 32 px patches. High detail allows up to 2,500 patches (excerpt) | Batch API within 24 h. Not published for single requests | Yes. Structured Outputs with `strict` (excerpt) | Not used for training by default. Abuse logs up to 30 days (excerpt) |
| Local model (Ollama or LM Studio) | $0 in fees (power not counted) | $0 | No limit | Depends on the model. For example, Gemma 3 resizes every image to 896 × 896 | Not measured. Third-party speed estimates suggest about 6 to 13 s of output time on a mid-range GPU (unverified) | Ollama: `format` takes a JSON schema (excerpt). LM Studio: `response_format` json_schema (excerpt) | The images stay on the PC |

## 1. Cloudflare Workers AI (excerpt)

**Free limit and price.** Every account gets 10,000 neurons per day for free, on the Free and Paid plans. The count resets at 00:00 UTC. On Workers Free, requests above the limit fail with error 3036 (HTTP 429). Workers Paid costs at least $5 a month, still includes the 10,000 free neurons a day, and bills $0.011 per 1,000 neurons above that. Since 2026-07-28, some models answer 403 (error 5035) on Workers Free. These include `@cf/google/gemma-4-26b-a4b-it`, Kimi K2.6, Kimi K2.7 Code, the GLM-5.x models and the DeepSeek V4 models.

**Vision models and what 150 photos cost.** Prices come from the pricing page. Where the excerpt gave only dollars, neurons were worked out at $0.011 per 1,000 neurons. The "per photo" column assumes that an image counts as about 1,600 input tokens, plus 500 tokens of prompt and 600 output tokens. Cloudflare's real token count for an image was not found (not verified).

| Model | Price per 1M tokens (input / output) | Neurons per photo (estimate) | Photos per free day | Neurons for 150 photos |
|---|---|---|---|---|
| `@cf/meta/llama-3.2-11b-vision-instruct` | $0.049 / $0.676 (4,410 / 61,493 neurons) | 46 | about 217 | about 6,900 (within the free limit) |
| `@cf/google/gemma-4-26b-a4b-it` (Paid plan only) | $0.10 / $0.30 | 36 | about 282 | about 5,300 |
| `@cf/mistralai/mistral-small-3.1-24b-instruct` | $0.351 / $0.555 | 97 | about 103 | about 14,600 (4,600 over, $0.05 on Paid) |
| `@cf/meta/llama-4-scout-17b-16e-instruct` | $0.27 / $0.85 | 98 | about 102 | about 14,700 ($0.05 over, on Paid) |
| `@cf/moondream/moondream3.1-9B-A2B` | $0.30 / $1.00 | 112 | about 89 | about 16,800 ($0.07 over, on Paid) |
| `@cf/qwen/qwen3.8-27b` | $0.45 / $3.20 | 260 | about 38 | about 39,000 ($0.32 over, on Paid) |

The model catalog and changelog also list other models that take images, but their prices were not read: Kimi K2.5, K2.6 and K2.7 Code; GLM-5.3 Flash; DeepSeek V4 Pro and V4.1 Flash; Inkling 2 Small; LLaVA 1.5 7B (`@cf/llava-hf/llava-1.5-7b-hf`); and the Clef "decision" models. The catalog warns that some models will be removed. It names November 20, 2026 as a deadline but does not say which models are affected.

**Image size.** No per-image size limit or token count was found for these models (not verified). A community post sends the image as bytes in an `image` field next to `messages`. That post is from the community, not from Cloudflare.

**Time per photo.** Not published.

**Structured JSON.** The JSON Mode page uses `response_format` with `json_schema` and lists six supported models: `llama-3.3-70b-instruct-fp8-fast`, `llama-3-8b-instruct`, `llama-3.1-8b-instruct`, `hermes-2-pro-mistral-7b`, `deepseek-coder-6.7b-instruct-awq` and `deepseek-r1-distill-qwen-32b`. None of them takes images. Cloudflare says that the model may not follow the schema, in which case the request returns an error. JSON Mode does not stream. Whether the vision models accept `response_format` is not verified.

**Data.** Cloudflare does not use Workers AI inputs or outputs to train AI models. For standard inference it does not keep inputs or outputs after the response is delivered. It keeps metadata (model ID, timestamps, sizes, token counts). The exceptions are storage that you choose (R2, KV, AI Gateway logs) and legal obligations. The Llama 3.2 Vision page tags the model "zero data retention". A community post says that Llama 3.2 Vision first needs a one-time request that accepts the Meta license (community, not official).

## 2. Anthropic API (pages opened)

**Models.** All current Claude models take text and images.

| Model | Input / output per 1M tokens | Batch API input / output |
|---|---|---|
| Claude Haiku 5.5 (`claude-haiku-5-5`, prompts up to 100,000 tokens) | $0.10 / $0.50 | $0.05 / $0.25 |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | $2 / $10 | $1 / $5 |
| Claude Opus 5.5 (`claude-opus-5-5`) | $4 / $20 | $2 / $10 |
| Claude Fable 5.2 (`claude-fable-5-2`) | $8 / $40 | $4 / $20 |
| Claude Haiku 4.5 (older, still available) | $1 / $5 | $0.50 / $2.50 |
| Claude Sonnet 4.6 (older, still available) | $3 / $15 | $1.50 / $7.50 |

The API has no free tier and no free credits. The smallest credit purchase is $5. Claude 4.7 and later models use a newer tokenizer that makes about 30% more tokens from the same text.

**Image token formula.** An image costs `⌈width / 28⌉ × ⌈height / 28⌉` visual tokens. Each model has a limit:

| Tier | Models | Max long edge | Max visual tokens |
|---|---|---|---|
| High resolution | Claude 4.7 and later (including Haiku 5.5, Sonnet 5.5, Opus 5.5) | 2,576 px | 4,784 |
| Standard | All other models (for example Haiku 4.5) | 1,568 px | 1,568 |

Claude scales a larger image down to the largest size that fits both limits and keeps the aspect ratio. Then it pads the image to a multiple of 28 px. Other limits: 8,000 × 8,000 px at most, 10 MB (base64) per image on the API, and JPEG, PNG, GIF or WebP only. The docs suggest resizing before upload to lower latency and cost.

For the assumed 1568 × 1045 photo:

- High-resolution models: the photo is not resized and costs 56 × 38 = 2,128 tokens.
- Haiku 4.5: the photo is resized to 1345 × 896 and costs 1,568 tokens.
- For comparison, a full 6000 × 4000 photo costs 4,704 tokens on a high-resolution model (resized to 2352 × 1568) and 1,536 tokens on Haiku 4.5 (resized to 1344 × 896).

**Cost** (2,128 or 1,568 image tokens + 500 prompt tokens, and 600 output tokens):

| Model | Per photo | Batch of 150 | Month | Batch of 150, Batch API | Month, Batch API |
|---|---|---|---|---|---|
| Haiku 5.5 | $0.00056 | $0.08 | $0.34 | $0.04 | $0.17 |
| Haiku 4.5 | $0.0051 | $0.76 | $3.04 | $0.38 | $1.52 |
| Sonnet 5.5 | $0.011 | $1.69 | $6.75 | $0.84 | $3.38 |
| Opus 5.5 | $0.023 | $3.38 | $13.51 | $1.69 | $6.75 |

Thinking tokens are billed as output tokens, even when the thinking text is not returned. Each extra 1,000 output tokens per photo adds this much to a batch of 150: $0.075 on Haiku 5.5, $0.75 on Haiku 4.5, $1.50 on Sonnet 5.5 and $3.00 on Opus 5.5 (half that on the Batch API). Haiku 5.5 accepts `thinking: {type: "disabled"}` at effort `high` or below. Sonnet 5.5 rejects `disabled`: its lowest setting is `between_tools`. Opus 5.5 cannot turn thinking off.

**Time per photo.** With the Batch API, most batches finish in under 1 hour. Results are ready when every request is done or after 24 hours, whichever comes first. Requests that are not done after 24 hours expire and are not billed. For single requests, the docs give only relative latency (Haiku 5.5 "Fastest", Sonnet 5.5 "Fast", Opus 5.5 "Moderate"), not seconds.

**Structured JSON.** There are two ways: JSON outputs (`output_config.format` with a JSON schema) and strict tool use (`strict: true`). Both are stable, work on every model, and work in the Batch API. Schema limits: `enum` with numbers is supported. `minimum` and `maximum` are not supported: the SDK helpers move them into the description and check them after the response. Required properties come first in the output. A refusal or a `max_tokens` stop can return output that does not match the schema.

**Data.**

- Commercial Terms (effective 2025-06-17): "Anthropic may not train models on Customer Content from Services."
- The API data retention page says that retained data is never used for training without express permission, and that prompts and outputs are not retained by default. The exception is the "Covered Models" (Fable and Mythos), which require 30-day retention.
- The Batch API stores requests and results for up to 29 days. A batch can be deleted earlier.
- The Files API keeps files until they are deleted.
- Structured outputs cache only the schema, for up to 24 hours.
- Flagged content may be kept for up to 2 years.
- The privacy-center article on commercial retention could not be opened (not verified).

## 3. Google Gemini API (excerpt)

**Models that take images.**

- `gemini-3.8-flash`: the newest Flash model, stable.
- `gemini-3.6-flash`.
- `gemini-3.5-flash-lite`: stable, generally available since 2026-07-21.
- `gemini-3.1-flash-lite`.
- `gemini-3.1-pro-preview`.

A Google note of 2026-09-18 says that new projects should use 3.5 Flash-Lite or 3.8 Flash, and that the 2.5 models stay available only to earlier users. A "latest models" page also names Gemini 4 models, which the models index does not list (not verified).

**Paid prices** (per 1M tokens, input covers text, image and video; output includes thinking tokens):

- 3.5 Flash-Lite: $0.30 input, $2.50 output.
- 3.8 Flash: $0.75 input, $3.75 output until 2026-12-31. From 2027-01-01: $1.50 input, $7.50 output.
- Batch API: 50% of the standard price. Google aims to finish a batch within 24 hours, but this is not guaranteed.

**Image tokens and size.**

- Gemini 3 and later: `media_resolution` sets the most tokens one image can use: about 280 (low), 560 (medium), 1,120 (high) and 2,240 (ultra high). The default is about 1,120. It can be set for each image.
- Older models: 258 tokens if both sides are 384 px or less. Otherwise, the image is cut into 768 × 768 tiles at 258 tokens each.
- An inline request can be up to 20 MB in total (another page says 100 MB). Larger files go through the File API.
- Formats: PNG, JPEG, WEBP, HEIC, HEIF.

**Cost** (1,120 image tokens + 500 prompt tokens, and 600 output tokens):

| Model | Batch of 150 | Month | Batch API: batch / month |
|---|---|---|---|
| 3.5 Flash-Lite | $0.30 | $1.19 | $0.15 / $0.60 |
| 3.8 Flash, until 2026-12-31 | $0.52 | $2.08 | $0.26 / $1.04 |
| 3.8 Flash, from 2027-01-01 | $1.04 | $4.16 | $0.52 / $2.08 |

**Free tier.** Input and output are free of charge on the free tier for 3.5 Flash-Lite and 3.8 Flash. Context caching is not available on the free tier. Google no longer publishes the free limits for each model. AI Studio shows them for each project. Limits apply per project, the daily count resets at midnight Pacific time, and Google says the limits "are not guaranteed". Third-party readings (not official):

- 3.5 Flash-Lite: 15 requests per minute and 500 requests per day (read in AI Studio on 2026-10-23, per a GitHub pull request). At that rate, 150 photos take at least 10 minutes and fit in one day.
- Newer Flash: 20 requests per day (forum posts). At that rate, 150 photos take 8 days.

**Structured JSON.** Use `response_mime_type: "application/json"` with `response_json_schema` on generateContent. The newer Interactions API uses a `response_format` object instead. Supported on the Gemini 3 and 4 series (excerpt).

**Data.**

- Free tier (Unpaid Services, including AI Studio and the unpaid API quota): Google uses prompts and responses to improve its products and machine-learning technology. Human reviewers may read and annotate them, after Google disconnects them from the account and API key. Google asks users not to send sensitive or personal information.
- Paid Services: prompts and responses are not used to improve products.
- In the European Economic Area, Switzerland and the UK, the Paid Services data terms apply to all services, including the free quota.
- Abuse monitoring: prompts, context and output are kept for 55 days. They are not used to train models other than the ones that enforce the usage policy.
- The Interactions API keeps interactions for 55 days on the paid tier and 1 day on the free tier.

## 4. OpenAI API (excerpt)

**Models.** The pages disagree about model names, so check the live pricing page. All of these models take text and images:

| Model | Input / output per 1M tokens |
|---|---|
| GPT-6.2 Astra | $8 / $40 |
| GPT-6.2 Sol | $2 / $10 |
| GPT-6 Luna | $0.10 / $0.50 |
| GPT-5.4 mini | $0.75 / $4.50 |
| GPT-5.4 nano | $0.20 / $1.25 |

GPT-5, GPT-5 mini and GPT-5 nano are marked deprecated or shut down. An OpenAI FAQ says that text models bill image tokens at the text input price. No free API tier was found (not verified).

**Image tokens and size.**

- Newer models cut the image into 32 × 32 px patches and multiply the patch count by a model multiplier: 1.2 for gpt-6-astra, gpt-5.4 and gpt-5-mini, and 1.5 for gpt-5-nano. The multipliers for Sol and Luna were not found (not verified).
- On gpt-6-astra, "high" detail allows up to 2,500 patches and scales larger images down. "Original" detail keeps the size and rejects any image above 30,000 patches. Example from the docs: 1024 × 1024 at high detail costs 1,229 tokens.
- A 1568 × 1045 photo is 49 × 33 = 1,617 patches, which is under 2,500, so it is not resized. At a multiplier of 1.2 that is about 1,940 tokens.
- Formats: PNG, JPEG, WEBP, non-animated GIF. A request can carry up to 512 MB and 1,500 images.

**Cost** (1,940 image tokens + 500 prompt tokens, and 600 output tokens):

| Model | Batch of 150 | Month | Batch API: batch / month |
|---|---|---|---|
| GPT-6 Luna | $0.08 | $0.33 | $0.04 / $0.16 |
| GPT-5.4 nano | $0.19 | $0.74 | $0.09 / $0.37 |
| GPT-5.4 mini | $0.68 | $2.72 | $0.34 / $1.36 |
| GPT-6.2 Sol | $1.63 | $6.53 | $0.82 / $3.26 |
| GPT-6.2 Astra | $6.53 | $26.11 | $3.26 / $13.06 |

**Time per photo.** The Batch API is 50% off and finishes within 24 hours. 24 hours is the only completion window. Flex processing costs the same as Batch but is not offered on GPT-6.2 Astra or Sol. No latency in seconds is published for single requests.

**Structured JSON.** Structured Outputs: `json_schema` with `strict` makes the model match the schema. Strict mode accepts only a subset of JSON Schema. It works in the Responses, Chat Completions and Batch APIs.

**Data.**

- Data sent to the API has not been used to train OpenAI models since 2023-03-01, unless the customer opts in.
- Abuse-monitoring logs are kept for up to 30 days by default.
- Zero Data Retention and Modified Abuse Monitoring need OpenAI's approval.

## 5. Local vision model on a Windows PC (excerpt)

**Runners.**

- Ollama on Windows needs Windows 10 22H2 or newer. NVIDIA cards need driver 551.61 or newer and compute capability 5.0 or higher. On Windows, AMD cards use ROCm only for the RX 7000 and Radeon PRO W7000 series. Other AMD cards use Vulkan, which is on by default.
- LM Studio runs GGUF models through llama.cpp, and MLX models (on Macs).

**Models.** The sizes are Ollama download sizes, which are the weights only:

| Model (Ollama name) | Sizes | How it reads an image |
|---|---|---|
| `qwen2.5vl` | 3b 3.2 GB, 7b 6.0 GB, 32b 21 GB, 72b 49 GB | Dynamic resolution, 4 to 16,384 visual tokens per image by default. The model card suggests a range such as 256 to 1,280 tokens (`min_pixels` and `max_pixels` in multiples of 28 × 28) |
| `qwen3-vl` | 2b 1.9 GB, 4b 3.3 GB, 8b 6.1 to 6.2 GB, 30b 20 GB, 32b 21 GB, 235b 143 GB | Not read |
| `llama3.2-vision` | 11b 7.8 GB, 90b 55 GB | Not read |
| `gemma3` | 4b 3.3 to 3.4 GB, 12b 8.1 to 8.2 GB, 27b 17 GB (1b and 270m are text only) | Every image is resized to 896 × 896 and costs 256 tokens. "Pan and Scan" (off by default) can split an image into several 896 × 896 crops |
| `gemma4` | e2b 4.6 to 7.5 GB, latest 6.6 to 9.5 GB, 12b 7.7 to 8.0 GB, 26b 16 to 19 GB, 31b 19 to 20 GB | Not read |

**Memory (VRAM and RAM).** The only official per-model figure found is in Ollama's Llama 3.2 Vision post (November 2024): the 11B model needs at least 8 GB of VRAM and the 90B model at least 64 GB. For the other models, the VRAM and system RAM needed (weights plus context) are not verified.

**Time per photo.** No primary measurement was found. Third-party estimates of output speed for a 7B model at Q4 are 45 to 60 tokens per second on an RTX 3060 12 GB, and 52 to 96 tokens per second on an RTX 4070. At those speeds, 600 output tokens take about 6 to 13 seconds, plus the time to process the image (not measured). For 150 photos, that is about 15 to 33 minutes plus image time. These are unverified estimates.

**Structured JSON.**

- Ollama: the `format` field takes `"json"` or a JSON schema. The docs show a vision example that sends `images` together with a schema. Ollama's cloud models do not support structured outputs.
- LM Studio: `/v1/chat/completions` takes a JSON schema in `response_format`. GGUF models use llama.cpp grammar sampling. The docs warn that models under 7B may fail at it. No documented example combines an image with a schema.

**Data.** Inference runs on the PC, so the images are not uploaded. Ollama's separate cloud models are a different service and are not covered here.

## Gaps (not verified)

- Cloudflare: how many tokens an image counts as on each vision model, the image size limit, and whether the vision models accept JSON Mode.
- Gemini: the official free-tier limits for each model (Google shows them only in AI Studio).
- OpenAI: the image multiplier for GPT-6.2 Sol and GPT-6 Luna, whether any free tier exists, and which model names are current.
- Local: VRAM, RAM and seconds per photo on the actual PC.
- All APIs: latency in seconds for a single request.

## Sources

All were read on 2026-12-11. "Opened" means that the page was read in full. "Excerpt" means that only a search-engine excerpt of the page was read.

Cloudflare (excerpt):
- Pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Model catalog: https://developers.cloudflare.com/workers-ai/models/
- Llama 3.2 11B Vision: https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/
- Llama Vision tutorial: https://developers.cloudflare.com/workers-ai/guides/tutorials/llama-vision-tutorial/
- Moondream 3.1: https://developers.cloudflare.com/workers-ai/models/moondream3.1-9B-A2B/
- Gemma 4 26B: https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/
- Changelog: https://developers.cloudflare.com/changelog/product/workers-ai/
- Models that need Workers Paid: https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/
- Errors: https://developers.cloudflare.com/workers-ai/platform/errors/
- Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/
- JSON Mode: https://developers.cloudflare.com/workers-ai/features/json-mode/
- Data usage: https://developers.cloudflare.com/workers-ai/platform/data-usage/
- Community post on Mistral Small 3.1 vision (community): https://community.cloudflare.com/t/using-mistral-small-3-1-24b-instruct-for-a-vision-task/791748

Anthropic (opened):
- Models overview: https://platform.claude.com/docs/en/about-claude/models/overview
- Pricing: https://platform.claude.com/docs/en/about-claude/pricing
- Haiku 5.5: https://platform.claude.com/docs/en/models/haiku-5-5/overview
- Vision: https://platform.claude.com/docs/en/build-with-claude/vision
- Resizing rule: https://platform.claude.com/docs/en/build-with-claude/vision-coordinates
- Structured outputs: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Batch processing: https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Thinking: https://platform.claude.com/docs/en/build-with-claude/thinking
- API and data retention: https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
- Commercial Terms: https://www.anthropic.com/legal/commercial-terms
- Not opened (host blocked): https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data

Google (excerpt):
- Pricing: https://ai.google.dev/gemini-api/docs/pricing
- Rate limits: https://ai.google.dev/gemini-api/docs/rate-limits
- Models: https://ai.google.dev/gemini-api/docs/models
- Gemini 3.5 Flash-Lite: https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite
- Gemini 3.8 Flash: https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash
- Gemini 3.6 Flash and 3.5 Flash-Lite launch: https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-6-flash-3-5-flash-lite-3-5-flash-cyber/
- Media resolution: https://ai.google.dev/gemini-api/docs/media-resolution
- Image understanding: https://ai.google.dev/gemini-api/docs/image-understanding
- Structured output: https://ai.google.dev/gemini-api/docs/structured-output
- Batch API: https://ai.google.dev/gemini-api/docs/batch-api
- Terms: https://ai.google.dev/gemini-api/terms
- Abuse monitoring: https://ai.google.dev/gemini-api/docs/usage-policies
- Logs: https://ai.google.dev/gemini-api/docs/logs-policy
- Free-tier readings (third party): https://github.com/mnfst/awesome-free-llm-apis/pull/176
- Free-tier readings (forum): https://discuss.ai.google.dev/t/gemini-3-8-flash-free-tier-20-rpd-is-too-limited-for-practical-evaluation/180609

OpenAI (excerpt):
- Pricing: https://developers.openai.com/api/docs/pricing
- Models: https://developers.openai.com/api/docs/models
- GPT-6.2 Sol: https://developers.openai.com/api/docs/models/gpt-6.2-sol
- GPT-6 Luna: https://developers.openai.com/api/docs/models/gpt-6-luna
- GPT-5.4 mini and nano: https://openai.com/index/introducing-gpt-5-4-mini-and-nano/
- Images and vision: https://developers.openai.com/api/docs/guides/images-vision
- Image cost calculator: https://developers.openai.com/api/docs/guides/image-cost-calculator
- Structured outputs: https://developers.openai.com/api/docs/guides/structured-outputs
- Batch API: https://developers.openai.com/api/docs/guides/batch
- Data controls: https://developers.openai.com/api/docs/guides/your-data

Local (excerpt):
- Ollama library: https://ollama.com/library/qwen2.5vl, https://ollama.com/library/qwen3-vl, https://ollama.com/library/llama3.2-vision, https://ollama.com/library/gemma3, https://ollama.com/library/gemma4
- Ollama Llama 3.2 Vision post (VRAM): https://ollama.com/blog/llama3.2-vision
- Ollama on Windows: https://docs.ollama.com/windows
- Ollama hardware support: https://docs.ollama.com/gpu
- Ollama structured outputs: https://docs.ollama.com/capabilities/structured-outputs
- LM Studio structured output: https://lmstudio.ai/docs/advanced/structured-output
- Gemma 3 model card: https://ai.google.dev/gemma/docs/core/model_card_3
- Qwen2.5-VL 7B model card: https://huggingface.co/Qwen/Qwen2.5-VL-7B-Instruct
- Third-party speed estimates (unverified, from search excerpts of several sites, including): https://modelfit.io/gpu/rtx-3060/, https://singhajit.com/llm-inference-speed-comparison/
