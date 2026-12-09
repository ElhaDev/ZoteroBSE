export interface Source {
  title: string;
  url: string;
}

export interface AIRequest {
  system: string;
  prompt: string;
  /** Let the model search the web (claim status checks). */
  webSearch?: boolean;
  maxSearches?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface AIResult {
  text: string;
  sources: Source[];
}

/**
 * Every AI feature talks to this interface, so new backends (e.g. a local
 * Claude Code process) can be added without touching the features.
 */
export interface AIBackend {
  readonly name: string;
  complete(req: AIRequest): Promise<AIResult>;
}

export class AIError extends Error {}
