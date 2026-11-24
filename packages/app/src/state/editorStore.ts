import { create } from 'zustand';

export interface EditorUIState {
  selectedSlideId: string | null;
  selectedElementIds: string[];
  zoom: number;
  pan: { x: number; y: number };
  activeTool: 'select' | 'text' | 'rect' | 'ellipse';
  isPresenting: boolean;
  copiedElements: any[];

  setSelectedSlideId: (id: string | null) => void;
  setSelectedElementIds: (ids: string[]) => void;
  toggleElementSelection: (id: string, multi?: boolean) => void;
  clearSelection: () => void;
  setZoom: (zoom: number) => void;
  setPan: (pan: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })) => void;
  setActiveTool: (tool: 'select' | 'text' | 'rect' | 'ellipse') => void;
  setIsPresenting: (val: boolean) => void;
  setCopiedElements: (elements: any[]) => void;
}

export const useEditorUIStore = create<EditorUIState>((set) => ({
  selectedSlideId: null,
  selectedElementIds: [],
  zoom: 1,
  pan: { x: 0, y: 0 },
  activeTool: 'select',
  isPresenting: false,
  copiedElements: [],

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
  setIsPresenting: (isPresenting) => set({ isPresenting }),
  setCopiedElements: (copiedElements) => set({ copiedElements })
}));
