import type { LocalEngineKind } from "@t3tools/contracts";
import { msg } from "gt-react";

/**
 * Translatable copy for descriptions authored on the server. Only clients import this file;
 * the server keeps its English strings unchanged.
 */
export const LOCAL_ENGINE_DESCRIPTION_COPY = {
  ollama: msg("One-command local model runner with built-in model registry and OpenAI API."),
  "llama-cpp": msg(
    "High-performance GGUF server (llama-server) with fine-grained KV cache, GPU offload, and context control.",
  ),
  mlx: msg(
    "Native Apple Silicon MLX inference server (mlx_lm.server) with unified-memory efficiency.",
  ),
  "lm-studio": msg("Desktop & headless local model manager (lms CLI) with GGUF and MLX runtimes."),
  vllm: msg("High-throughput PagedAttention inference server for NVIDIA / Linux GPU hosts."),
  sglang: msg("RadixAttention serving engine for fast prefix-cached multi-turn coding workloads."),
  omega: msg("Pure seeded-Omega native serving stack (omega-router / q36-serve / ollm)."),
} as const satisfies Record<LocalEngineKind, string>;
