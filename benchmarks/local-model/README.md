# Local model benchmark

P3-01 compares optional local runtimes against a fixed set of study questions. The initial suite uses the three prototype verses, with separate Sanskrit and editorial-gloss attribution. It includes English, Hindi, a Sanskrit quotation, a request outside the sample, and a question that tests whether the learner keeps control of a decision. The prompts use fixture content only. [Redmi benchmark results](RESULTS.md) · [Project AI contracts](../../docs/AI_ARCHITECTURE.md)

## Reproduce the SQLite baseline

Run from the repository root with the installed Node version and locked SQLite driver.

```sh
npm run data:fixtures
npm run data:fixtures:check
npm run data:sqlite
mkdir -p .build/benchmarks/local-model
npm run --silent benchmark:local-model -- prompts > .build/benchmarks/local-model/prompts.json
npm run --silent benchmark:local-model -- baseline > .build/benchmarks/local-model/sqlite-baseline.json
```

The baseline requires the database package hash to match the validated fixture. It checks the expected passage IDs in the first three results, requires empty results for the missing-verse case, and records warm p50 and p95 lookup timing over 100 rounds of the suite. The cases and human review criteria are in `cases.json`. The generated prompts omit the answer key. The Hindi question deliberately uses natural wording to measure a known risk for exact-match retrieval. Leave the evaluator fixed when comparing runs.

## Device and runtime candidates

| Track | First candidate | Check on the target device |
| --- | --- | --- |
| Android CPU | `llama.cpp` v1.1.1, Qwen2.5-1.5B-Instruct GGUF Q4_K_M | Exercise the CPU backend on the Redmi Note 9S on Android 12. The phone reports `arm64-v8a`, 5,714,600 kB total RAM, and 76,124,028 KiB free under `/data` at preflight. [Android llama.cpp guide](https://github.com/ggml-org/llama.cpp/blob/v1.1.1/docs/android.md) · [Official Qwen artifact](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/tree/91cad51170dc346986eccefdc2dd33a9da36ead9) |
| Android and Apple alternative | LiteRT-LM, beginning with Gemma 3 1B | Check the available backend and exact model conversion and license on each device. Run the same evidence cases and record differences in model and settings. [LiteRT-LM model and hardware guide](https://developers.google.com/edge/litert-lm/overview) |
| Eligible Apple devices | Apple `SystemLanguageModel` | Check `availability` and language support at runtime on actual target devices. Repeat the evidence cases on eligible iPhone or iPad hardware. [Apple Foundation Models guide](https://developer.apple.com/documentation/FoundationModels/generating-content-and-performing-tasks-with-foundation-models) |

The Apache-2.0 Qwen file is `qwen2.5-1.5b-instruct-q4_k_m.gguf` from revision `91cad51170dc346986eccefdc2dd33a9da36ead9`, 1,117,320,736 bytes, with SHA-256 `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`. Confirm consent and memory and storage capacity before downloading weights or transferring them to a device. Store downloads, model outputs, and runtime builds under `.build/benchmarks/local-model`. [Official Qwen file list](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/tree/91cad51170dc346986eccefdc2dd33a9da36ead9)

## Run the local model cases

Build the pinned runtime for `arm64-v8a` with Android NDK `27.1.12297006`, Android API 28, a static C++ runtime, and CPU execution. Keep the generic binary to reproduce the first run. On a device that reports `asimddp` in `/proc/cpuinfo`, reconfigure the same build with `-U HAVE_DOTPROD -U HAVE_FP16_VECTOR_ARITHMETIC -DGGML_CPU_ARM_ARCH=armv8.2-a+dotprod` to test the dot-product variant. Check that CMake reports `HAVE_DOTPROD` as successful. [Linux ARM64 feature flags](https://docs.kernel.org/arch/arm64/elf_hwcaps.html#the-hwcaps)

For an approved model on a USB-connected Android device, run from the repository root. Select a new output directory for every run.

```sh
ADB_BIN="$HOME/Android/Sdk/platform-tools/adb" \
  bash benchmarks/local-model/run-android.sh /path/to/android/llama-server \
  /path/to/model.gguf .build/benchmarks/local-model/redmi-dotprod
```

The script verifies the copied model's checksum, starts an authenticated loopback server, and runs the eight cases. It uses four CPU threads, a 2,048-token context, 128-token batches, and one request at a time. Temperature is zero, seed is 42, prompt caching is disabled, and each case has a 224-output-token limit. It saves the runtime and model hashes, device and radio state, health readiness, peak RSS, battery readings, and the response report. On exit it stops the runtime, removes the USB forward, and removes the temporary files. Leave the phone in airplane mode with Wi-Fi off to reproduce the runs here.

For an already running local runtime, use `npm run --silent benchmark:local-model -- local "$host_port"`. An authenticated server accepts its token through `SATSANG_BENCHMARK_API_KEY`.

The first-text latency is observed by the client and includes the USB hop in a forwarded run. Decode throughput is reported by the runtime. Missing timings remain `null`. The automated checks cover JSON shape, response status, the allowlist, required citation IDs, and the requested exact Sanskrit phrase. Review each answer against the case rubric for factual support, attribution, language, and learner agency. Count unsupported claims separately from citation-format failures. Run repeated and sustained-load measurements before using this prototype benchmark to choose a release runtime. Record storage, load, timings, memory, thermal behavior, and failures independently for each device and backend.
