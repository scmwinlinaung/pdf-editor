interface UnderlayPage {
    getViewport(o: {
        scale: number;
    }): {
        width: number;
        height: number;
    };
    render(o: {
        canvas: HTMLCanvasElement;
        canvasContext: CanvasRenderingContext2D;
        viewport: {
            width: number;
            height: number;
        };
    }): {
        promise: Promise<void>;
        cancel(): void;
    };
    cleanup(): void;
}
interface UnderlayDoc {
    getPage(n: number): Promise<UnderlayPage>;
}

export type { UnderlayDoc as U, UnderlayPage as a };
