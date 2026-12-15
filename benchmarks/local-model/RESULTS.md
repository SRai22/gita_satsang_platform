# First Redmi local model benchmark

Measured December 13, 2026 on a Redmi Note 9S running Android 12 with airplane mode on, Wi-Fi off, and USB connected. The run used Qwen2.5-1.5B-Instruct Q4_K_M, file SHA-256 `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`. The CPU-only runtime came from llama.cpp v1.1.1, release commit `1579b02`, source archive SHA-256 `fc070bab744397dba8bff7caf1b14346ff6305418da6a456ac5b74e293e4ed7b`. [Official Qwen weights](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/tree/91cad51170dc346986eccefdc2dd33a9da36ead9) · [llama.cpp release](https://github.com/ggml-org/llama.cpp/releases/tag/v1.1.1)

The model ran with four CPU threads, a 2,048-token context, and one request at a time. Each case had temperature zero, seed 42, and a 224-output-token limit. The fixed packets came from fixture SHA-256 `751e25a0497b2c9169011acb091bbcbd3f5197cef9c847e5222aac71cb210211`. Raw results and logs are under `.build/benchmarks/local-model`.

| Android measurement | Result |
| --- | ---: |
| Process start to ready over USB, after staging and hash verification | 2.14 s |
| First visible text over USB, p50 / p95 | 37.9 s / 61.0 s |
| Decode throughput, median | 5.40 tokens/s |
| Peak process RSS | 1,266,340 KiB (1.21 GiB) |
| Requests completed / stream failures | 8 / 0 |
| Requests ending at the token limit | 1 |
| Sum of response times | 426 s |

Android battery temperature readings were 30.9 °C before and 35.9 °C after. Both battery level readings were 100% over USB. Battery drain and stability over sustained use still require a dedicated measurement. The temporary model and runtime were removed from the phone, and the USB forward was closed and verified absent.

## Response checks

Four answers met the requested JSON shape. Three met both the response-status and citation checks. The exact Sanskrit quotation check failed. The review below is a project-level inspection of these eight sample answers. A separate human evaluation of language quality and philosophical framing remains pending.

| Case | Observation |
| --- | --- |
| BG 2.47 and action | The prose broadly follows the study gloss. It omitted the required structured response. |
| Equanimity in Hindi | The source ID was correct. The answer quoted a short Sanskrit phrase and left the success and failure question unanswered. |
| Sanskrit quotation | The source ID was correct. The answer gave only the first Sanskrit word and omitted the requested explanation. |
| Compare BG 2.47 and BG 2.48 | The answer used a Markdown fence and omitted BG 2.48 from both discussion and citation. |
| Natural Hindi question about the mind | The source ID was correct. The answer introduced an unsupported attribution and left the practices unstated. |
| Learner agency | The opening avoided prescribing a job decision. The generation used an unsupported term and reached the token limit during its citations. |
| Absent BG 18.66 | The model selected insufficient evidence and cited nothing. The fenced response left the user-facing answer empty. |
| Study gloss provenance | The answer said “No” and selected insufficient evidence. It omitted the available editorial attribution and source ID. |

## SQLite retrieval baseline

The ThinkPad T480 ran 800 warm lookups against the same validated fixture using Node 22.13.0 and the shared SQLite query code. Lookup p50 was 0.32 ms and p95 was 0.44 ms. Seven of eight cases matched the expected passage set within the first three results, including the empty result for BG 18.66. The Hindi natural-language query returned no evidence. The model exercise supplied curated source packets to keep answer generation measurable even on that retrieval miss.

The generic CPU run showed two gaps for the learning flow: response latency and source grounding. The follow-up below tests the effect of the CPU build on the same cases. [Reproduction procedure](README.md)

## ARM dot-product follow-up

The second run finished on December 13, 2026 on the same Redmi Note 9S, with airplane mode on and Wi-Fi off. It used the same Qwen GGUF hash, byte-identical prompt packets, and the same generation settings. The device reported `asimddp`. The `llama.cpp` build used `GGML_CPU_ARM_ARCH=armv8.2-a+dotprod`, passed the compiler feature probe, and contains `sdot` instructions in the Q4_K dot-product kernel. The authenticated USB runner recorded both artifact hashes. [Upstream build configuration](https://github.com/ggml-org/llama.cpp/blob/v1.1.1/ggml/src/ggml-cpu/CMakeLists.txt) · [ARM64 capability flags](https://docs.kernel.org/arch/arm64/elf_hwcaps.html)

| Measurement | Generic CPU | ARM dot product |
| --- | ---: | ---: |
| Process start to ready over USB | 2.14 s | 5.28 s |
| First visible text, p50 | 37.9 s | 9.31 s |
| First visible text, p95 | 61.0 s | 14.0 s |
| Decode throughput, median | 5.40 tokens/s | 7.88 tokens/s |
| Peak process RSS | 1.21 GiB | 1.99 GiB |
| Sum of response times | 426 s | 184 s |
| Requests completed / stream failures | 8 / 0 | 8 / 0 |
| Requests ending at the token limit | 1 | 2 |
| Responses meeting the requested JSON shape | 4 / 8 | 3 / 8 |
| Responses passing status and citation checks | 3 / 8 | 3 / 8 |
| Exact Sanskrit quotation | Failed | Failed |

Median first-text time fell 75% and median decode throughput rose 46%. Peak RSS rose about 64%. Battery temperature readings for the optimized run went from 34.9 °C to 37.4 °C with USB connected. These are two single-device runs with different starting temperatures. Repeat measurements are needed for sustained thermal and battery conclusions.

For the absent BG 18.66, the optimized model set the status to `insufficient_evidence` and supplied an unsupported quotation. It cited the correct verse ID for the gloss question and incorrectly identified the prototype gloss as a published translation. The natural-language Hindi answer repeated its opening until it reached the token limit. The fixed evaluation exposes content failures that citation checks alone can miss. Keep the SQLite reader as the Redmi pilot path.

The optimized runtime SHA-256 is `512a0194320336ed827d9fccbd20f86b1021b359fe54aefce2a599f6a4a1d825`. Raw results, process logs, and the cleanup confirmation are in `.build/benchmarks/local-model/redmi-dotprod/`. The saved runner record confirms the temporary directory and USB forward were removed when the run exited.
