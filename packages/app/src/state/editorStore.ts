import { create } from 'zustand';

export type EditorTool = 'select' | 'text' | 'shape' | 'pen' | 'highlighter' | 'eraser';
export type WorkspaceMode = 'editor' | 'presenter' | 'library';

export interface EditorUIState {
  activeWorkspace: WorkspaceMode;
  selectedSlideId: string | null;
  selectedElementIds: string[];
  zoom: number;
  pan: { x: number; y: number };
  activeTool: EditorTool;
  penColor: string;
  penWidth: number;
  showNotesPane: boolean;
  isPresenting: boolean;
  copiedElements: any[];

  setActiveWorkspace: (mode: WorkspaceMode) => void;
  setSelectedSlideId: (id: string | null) => void;
  setSelectedElementIds: (ids: string[]) => void;
  toggleElementSelection: (id: string, multi?: boolean) => void;
  clearSelection: () => void;
  setZoom: (zoom: number) => void;
  setPan: (pan: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })) => void;
  setActiveTool: (tool: EditorTool) => void;
  setPenColor: (color: string) => void;
  setPenWidth: (width: number) => void;
  toggleNotesPane: () => void;
  setIsPresenting: (val: boolean) => void;
  setCopiedElements: (elements: any[]) => void;
}

export const useEditorUIStore = create<EditorUIState>((set) => ({
  activeWorkspace: 'editor',
  selectedSlideId: null,
  selectedElementIds: [],
  zoom: 1,
  pan: { x: 0, y: 0 },
  activeTool: 'select',
  penColor: '#0f172a',
  penWidth: 3,
  showNotesPane: false,
  isPresenting: false,
  copiedElements: [],

  setActiveWorkspace: (activeWorkspace) => set({ activeWorkspace }),
  setSelectedSlideId: (id) => set({ selectedSlideId: id, selectedElementIds: [] }),
  setSelectedElementIds: (ids) => set({ selectedElementIds: ids }),
  toggleElementSelection: (id, multi = false) =>
    set((state) => {
      if (!multi) {
        return { selectedElementIds: [id] };
      }
      return {
        selectedElementIds: state.selectedElementIds.includes(id)
          ? state.selectedElementIds.filter((elId) => elId !== id)
          : [...state.selectedElementIds, id]
      };
    }),
  clearSelection: () => set({ selectedElementIds: [] }),
  setZoom: (zoom) => set({ zoom: Math.min(Math.max(zoom, 0.2), 3) }),
  setPan: (pan) =>
    set((state) => ({
      pan: typeof pan === 'function' ? pan(state.pan) : pan
    })),
  setActiveTool: (tool) => set({ activeTool: tool }),
  setPenColor: (color) => set({ penColor: color }),
  setPenWidth: (width) => set({ penWidth: width }),
  toggleNotesPane: () => set((s) => ({ showNotesPane: !s.showNotesPane })),
  setIsPresenting: (isPresenting) => set({ isPresenting }),
  setCopiedElements: (copiedElements) => set({ copiedElements })
}));
