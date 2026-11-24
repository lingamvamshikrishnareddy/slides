import * as Y from 'yjs';

export interface CommandContext {
  readonly doc: Y.Doc;
  readonly origin: string;
  readonly undoManager: Y.UndoManager;
}

export type Command<TArgs> = (ctx: CommandContext, args: TArgs) => void;

export class CommandManager {
  readonly doc: Y.Doc;
  readonly undoManager: Y.UndoManager;
  readonly origin: string;

  constructor(doc: Y.Doc, origin = 'local-user') {
    this.doc = doc;
    this.origin = origin;

    // Scope undo manager to tracks slides and slideOrder
    const slidesMap = doc.getMap('slides');
    const slideOrder = doc.getArray('slideOrder');
    const deckMap = doc.getMap('deck');

    this.undoManager = new Y.UndoManager([slidesMap, slideOrder, deckMap], {
      captureTimeout: 0,
      trackedOrigins: new Set([origin])
    });
  }

  execute<TArgs>(command: Command<TArgs>, args: TArgs): void {
    const ctx: CommandContext = {
      doc: this.doc,
      origin: this.origin,
      undoManager: this.undoManager
    };

    this.undoManager.stopCapturing();
    this.doc.transact(() => {
      command(ctx, args);
    }, this.origin);
    this.undoManager.stopCapturing();
  }

  undo(): boolean {
    if (this.undoManager.canUndo()) {
      this.undoManager.undo();
      return true;
    }
    return false;
  }

  redo(): boolean {
    if (this.undoManager.canRedo()) {
      this.undoManager.redo();
      return true;
    }
    return false;
  }

  canUndo(): boolean {
    return this.undoManager.canUndo();
  }

  canRedo(): boolean {
    return this.undoManager.canRedo();
  }
}
