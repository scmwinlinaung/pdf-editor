/**
 * Thrown by a tool engine when the problem is better solved by a different
 * tool on this site — the error alert offers a cross-link to `suggestSlug`.
 */
export class ToolSuggestError extends Error {
  constructor(
    message: string,
    readonly suggestSlug: string,
  ) {
    super(message);
    this.name = 'ToolSuggestError';
  }
}
