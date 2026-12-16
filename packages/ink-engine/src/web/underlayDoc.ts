// Structural pdfjs-document surface the React stage needs for underlay
// pages. A real pdfjs PDFDocumentProxy satisfies it; native hosts can pass
// null and draw underlays onto the paper canvas themselves.

export interface UnderlayPage {
  getViewport(o: { scale: number }): { width: number; height: number };
  render(o: {
    canvas: HTMLCanvasElement;
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
  }): { promise: Promise<void>; cancel(): void };
  cleanup(): void;
}

export interface UnderlayDoc {
  getPage(n: number): Promise<UnderlayPage>;
}
