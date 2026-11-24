import React, { useState } from 'react';
import type { Deck, SlideElement } from '@deckforge/doc-model';
import {
  CommandManager,
  createElementCommand,
  deleteElementCommand,
  updateElementStyleCommand,
  reorderElementZCommand,
  createSlideCommand
} from '@deckforge/commands';
import { exportDeckZip, importDeckZip } from '@deckforge/doc-model';
import { usePlatform } from '../../context/PlatformContext.js';
import { useEditorUIStore } from '../../state/editorStore.js';
import {
  Type,
  Square,
  Circle,
  Triangle,
  Star,
  ArrowRight,
  Image as ImageIcon,
  Video as VideoIcon,
  Table as TableIcon,
  Music,
  Undo2,
  Redo2,
  Save,
  FolderOpen,
  ZoomIn,
  ZoomOut,
  Trash2,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Copy,
  Play,
  CheckCircle2,
  ChevronDown,
  Palette,
  Plus
} from 'lucide-react';

export type RibbonTab = 'file' | 'home' | 'insert' | 'design' | 'transitions' | 'view' | 'format';

export interface ToolbarProps {
  deck: Deck;
  commandManager: CommandManager;
  onDeckLoaded?: (newDeck: Deck) => void;
}

export const THEME_PRESETS: { name: string; bg: string; text: string; primary: string; accent: string }[] = [
  { name: 'Clean Light', bg: '#ffffff', text: '#0f172a', primary: '#2563eb', accent: '#38bdf8' },
  { name: 'Modern Navy', bg: '#0f172a', text: '#f8fafc', primary: '#38bdf8', accent: '#818cf8' },
  { name: 'Minimal Warm', bg: '#fefce8', text: '#292524', primary: '#d97706', accent: '#f59e0b' },
  { name: 'Forest Emerald', bg: '#064e3b', text: '#ecfdf5', primary: '#34d399', accent: '#6ee7b7' },
  { name: 'Slate Monochrome', bg: '#1e293b', text: '#ffffff', primary: '#94a3b8', accent: '#cbd5e1' }
];

export const Toolbar: React.FC<ToolbarProps> = ({ deck, commandManager, onDeckLoaded }) => {
  const platform = usePlatform();
  const [activeTab, setActiveTab] = useState<RibbonTab>('home');
  const [isFileMenuOpen, setIsFileMenuOpen] = useState(false);
  const [isShapePickerOpen, setIsShapePickerOpen] = useState(false);

  const {
    selectedSlideId,
    selectedElementIds,
    setSelectedElementIds,
    zoom,
    setZoom,
    clearSelection,
    setIsPresenting,
    copiedElements,
    setCopiedElements
  } = useEditorUIStore();

  const [canUndo, setCanUndo] = useState(() => commandManager.canUndo());
  const [canRedo, setCanRedo] = useState(() => commandManager.canRedo());

  // Keep Undo and Redo states reactively synchronized with Yjs undoManager
  React.useEffect(() => {
    const checkState = () => {
      setCanUndo(commandManager.canUndo());
      setCanRedo(commandManager.canRedo());
    };
    checkState();
    commandManager.undoManager.on('stack-item-added', checkState);
    commandManager.undoManager.on('stack-item-popped', checkState);
    commandManager.undoManager.on('stack-cleared', checkState);
    return () => {
      commandManager.undoManager.off('stack-item-added', checkState);
      commandManager.undoManager.off('stack-item-popped', checkState);
      commandManager.undoManager.off('stack-cleared', checkState);
    };
  }, [commandManager]);

  const currentSlide = selectedSlideId ? deck.slides[selectedSlideId] : undefined;
  const selectedElement: SlideElement | undefined =
    selectedElementIds.length === 1 && currentSlide
      ? currentSlide.elements[selectedElementIds[0]!]
      : undefined;

  // Insert Text
  const handleInsertText = () => {
    if (!selectedSlideId) return;
    const newId = 'el-' + Math.random().toString(36).substring(2, 9);
    commandManager.execute(createElementCommand, {
      slideId: selectedSlideId,
      element: {
        id: newId,
        type: 'text',
        name: 'Text box',
        x: 220,
        y: 180,
        w: 360,
        h: 70,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        locked: false,
        hidden: false,
        content: 'Click to add text',
        fontSize: 28,
        fontFamily: 'Inter',
        color: '#0f172a',
        bold: false,
        italic: false,
        underline: false,
        align: 'left',
        verticalAlign: 'top'
      }
    });
    setSelectedElementIds([newId]);
  };

  // Insert Shape
  const handleInsertShape = (shapeType: 'rect' | 'ellipse' | 'triangle' | 'star' | 'arrow') => {
    if (!selectedSlideId) return;
    setIsShapePickerOpen(false);
    const newId = 'el-' + Math.random().toString(36).substring(2, 9);
    commandManager.execute(createElementCommand, {
      slideId: selectedSlideId,
      element: {
        id: newId,
        type: 'shape',
        shapeType,
        name: shapeType.charAt(0).toUpperCase() + shapeType.slice(1),
        x: 260,
        y: 160,
        w: 180,
        h: 180,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        locked: false,
        hidden: false,
        fill: '#3b82f6',
        stroke: '#1d4ed8',
        strokeWidth: 2,
        cornerRadius: shapeType === 'rect' ? 8 : 0
      }
    });
    setSelectedElementIds([newId]);
  };

  // Insert Image (Robust FileReader + Auto-select)
  const handleInsertImage = async () => {
    if (!selectedSlideId) return;
    const file = await platform.openFile('image/*');
    if (!file) return;

    const blob = new Blob([file.data as unknown as BlobPart], { type: file.mimeType || 'image/png' });
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const newId = 'el-' + Math.random().toString(36).substring(2, 9);
      commandManager.execute(createElementCommand, {
        slideId: selectedSlideId,
        element: {
          id: newId,
          type: 'image',
          name: file.name,
          src: dataUrl,
          x: 220,
          y: 100,
          w: 420,
          h: 280,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: false,
          fit: 'contain'
        }
      });
      setSelectedElementIds([newId]);
    };
    reader.readAsDataURL(blob);
  };

  // Clipboard operations
  const handleCopy = () => {
    if (!currentSlide || selectedElementIds.length === 0) return;
    const toCopy = selectedElementIds.map((id) => currentSlide.elements[id]).filter(Boolean);
    setCopiedElements(toCopy);
  };

  const handleCut = () => {
    if (!currentSlide || selectedElementIds.length === 0) return;
    const toCut = selectedElementIds.map((id) => currentSlide.elements[id]).filter(Boolean);
    setCopiedElements(toCut);
    for (const id of selectedElementIds) {
      commandManager.execute(deleteElementCommand, {
        slideId: currentSlide.id,
        elementId: id
      });
    }
    clearSelection();
  };

  const handlePaste = () => {
    if (!currentSlide || copiedElements.length === 0) return;
    const newSelected: string[] = [];
    for (const el of copiedElements) {
      const newId = 'el-' + Math.random().toString(36).substring(2, 9);
      commandManager.execute(createElementCommand, {
        slideId: currentSlide.id,
        element: {
          ...el,
          id: newId,
          x: el.x + 20,
          y: el.y + 20
        }
      });
      newSelected.push(newId);
    }
    setSelectedElementIds(newSelected);
  };

  // Insert Video
  const handleInsertVideo = () => {
    if (!selectedSlideId) return;
    const url = prompt('Enter video URL (MP4 or WebM):', 'https://www.w3schools.com/html/mov_bbb.mp4');
    if (!url) return;

    commandManager.execute(createElementCommand, {
      slideId: selectedSlideId,
      element: {
        type: 'video',
        name: 'Video Player',
        src: url,
        x: 200,
        y: 100,
        w: 480,
        h: 270,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        locked: false,
        hidden: false,
        autoplay: false,
        loop: false,
        controls: true
      }
    });
  };

  // Duplicate Element
  const handleDuplicateElement = () => {
    if (!selectedElement || !currentSlide) return;
    commandManager.execute(createElementCommand, {
      slideId: currentSlide.id,
      element: {
        ...selectedElement,
        x: selectedElement.x + 20,
        y: selectedElement.y + 20
      }
    });
  };

  // Save / Open .deck
  const handleSaveDeck = async () => {
    const zipData = await exportDeckZip(deck, commandManager.doc);
    const filename = `${deck.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.deck`;
    await platform.saveFile(filename, zipData, 'application/zip');
    setIsFileMenuOpen(false);
  };

  const handleOpenDeck = async () => {
    setIsFileMenuOpen(false);
    const file = await platform.openFile('.deck');
    if (!file) return;
    try {
      const { deck: loadedDeck } = await importDeckZip(file.data);
      if (onDeckLoaded) {
        onDeckLoaded(loadedDeck);
      }
    } catch (err) {
      alert('Failed to load .deck file: ' + (err as Error).message);
    }
  };

  // Apply Theme
  const handleApplyTheme = (themePreset: typeof THEME_PRESETS[0]) => {
    const slidesMap = commandManager.doc.getMap('slides');
    commandManager.doc.transact(() => {
      // Update deck theme
      const deckMap = commandManager.doc.getMap('deck');
      deckMap.set('theme', {
        id: themePreset.name.toLowerCase().replace(/\s+/g, '-'),
        name: themePreset.name,
        colors: {
          background: themePreset.bg,
          text: themePreset.text,
          primary: themePreset.primary,
          secondary: '#64748b',
          accent: themePreset.accent
        },
        fonts: { heading: 'Inter', body: 'Inter' }
      });

      // Update current slide background
      if (currentSlide) {
        const slideMap = slidesMap.get(currentSlide.id) as any;
        if (slideMap) {
          slideMap.set('background', themePreset.bg);
        }
      }
    }, 'theme-apply');
  };

  return (
    <header className="bg-white border-b border-slate-200 flex flex-col select-none relative z-50">
      {/* 1. TOP TITLE BAR */}
      <div className="h-11 px-4 flex items-center justify-between border-b border-slate-100 bg-white">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-gradient-to-br from-blue-600 to-indigo-600 rounded flex items-center justify-center text-white font-bold text-xs shadow-sm">
              D
            </div>
            <span className="font-bold text-slate-800 text-sm tracking-tight">Deckforge</span>
          </div>

          <span className="text-slate-300">|</span>

          <input
            type="text"
            defaultValue={deck.title}
            aria-label="Presentation title"
            className="text-xs font-semibold text-slate-700 hover:bg-slate-100 px-2 py-1 rounded transition border border-transparent focus:border-blue-500 focus:bg-white focus:outline-none min-w-[180px]"
            onBlur={(e) => {
              const metaMap = commandManager.doc.getMap('deck');
              metaMap.set('title', e.target.value);
            }}
          />

          <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-medium bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
            <CheckCircle2 size={12} />
            <span>Saved locally</span>
          </div>
        </div>

        {/* Top Right: Present & Quick Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPresenting(true)}
            className="flex items-center gap-1.5 text-xs bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 rounded-md font-semibold shadow-sm transition cursor-pointer"
          >
            <Play size={13} fill="currentColor" /> Present
          </button>
        </div>
      </div>

      {/* 2. RIBBON TAB HEADERS */}
      <div className="h-9 px-4 flex items-center gap-1 bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
        {/* File Button with Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsFileMenuOpen(!isFileMenuOpen)}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition cursor-pointer flex items-center gap-1 ${
              isFileMenuOpen ? 'bg-blue-600 text-white' : 'hover:bg-slate-200 text-slate-800'
            }`}
          >
            File <ChevronDown size={12} />
          </button>

          {/* File Dropdown Menu */}
          {isFileMenuOpen && (
            <div className="absolute left-0 top-full mt-1 w-52 bg-white rounded-lg shadow-xl border border-slate-200 py-1 z-50 text-xs">
              <button
                onClick={() => {
                  commandManager.execute(createSlideCommand, {});
                  setIsFileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2 cursor-pointer text-slate-700"
              >
                <Plus size={14} /> New Slide
              </button>
              <button
                onClick={handleOpenDeck}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2 cursor-pointer text-slate-700"
              >
                <FolderOpen size={14} /> Open .deck...
              </button>
              <button
                onClick={handleSaveDeck}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2 cursor-pointer text-slate-700 font-medium"
              >
                <Save size={14} /> Save .deck
              </button>
              <div className="border-t border-slate-100 my-1" />
              <button
                onClick={() => {
                  const jsonStr = JSON.stringify(deck, null, 2);
                  const blob = new Blob([jsonStr], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${deck.title}.json`;
                  a.click();
                  setIsFileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2 cursor-pointer text-slate-700"
              >
                Export JSON
              </button>
            </div>
          )}
        </div>

        {/* Ribbon Tabs */}
        {(['home', 'insert', 'design', 'transitions', 'view'] as RibbonTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 rounded transition cursor-pointer capitalize ${
              activeTab === tab
                ? 'bg-white text-blue-600 font-semibold shadow-xs border border-slate-200/80'
                : 'hover:bg-slate-200/70 text-slate-600'
            }`}
          >
            {tab}
          </button>
        ))}

        {/* Contextual Shape/Format tab when element is selected */}
        {selectedElement && (
          <button
            onClick={() => setActiveTab('format')}
            className={`px-3 py-1.5 rounded transition cursor-pointer font-semibold ${
              activeTab === 'format'
                ? 'bg-orange-50 text-orange-700 border border-orange-200 shadow-xs'
                : 'text-orange-600 hover:bg-orange-50/50'
            }`}
          >
            {selectedElement.type === 'shape' ? 'Shape Format' : 'Text Format'}
          </button>
        )}
      </div>

      {/* 3. RIBBON PANEL CONTENT */}
      <div className="h-16 px-4 flex items-center justify-between bg-white text-xs text-slate-700 overflow-x-auto">
        <div className="flex items-center gap-3">
          {/* HOME TAB */}
          {activeTab === 'home' && (
            <>
              {/* Undo / Redo */}
              <div className="flex items-center gap-1 border-r border-slate-200 pr-3">
                <button
                  onClick={() => {
                    commandManager.undo();
                    setCanUndo(commandManager.canUndo());
                    setCanRedo(commandManager.canRedo());
                  }}
                  disabled={!canUndo}
                  title="Undo (Ctrl+Z)"
                  className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                >
                  <Undo2 size={16} />
                </button>
                <button
                  onClick={() => {
                    commandManager.redo();
                    setCanUndo(commandManager.canUndo());
                    setCanRedo(commandManager.canRedo());
                  }}
                  disabled={!canRedo}
                  title="Redo (Ctrl+Y)"
                  className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                >
                  <Redo2 size={16} />
                </button>
              </div>

              {/* Clipboard: Cut, Copy, Paste */}
              <div className="flex items-center gap-1 border-r border-slate-200 pr-3">
                <button
                  onClick={handleCut}
                  disabled={selectedElementIds.length === 0}
                  title="Cut (Ctrl+X)"
                  className="px-2 py-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer text-xs"
                >
                  Cut
                </button>
                <button
                  onClick={handleCopy}
                  disabled={selectedElementIds.length === 0}
                  title="Copy (Ctrl+C)"
                  className="px-2 py-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer text-xs flex items-center gap-1"
                >
                  <Copy size={13} /> Copy
                </button>
                <button
                  onClick={handlePaste}
                  disabled={copiedElements.length === 0}
                  title="Paste (Ctrl+V)"
                  className="px-2 py-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer text-xs"
                >
                  Paste
                </button>
              </div>

              {/* New Slide */}
              <div className="flex items-center gap-1 border-r border-slate-200 pr-3">
                <button
                  onClick={() => commandManager.execute(createSlideCommand, {})}
                  className="flex flex-col items-center justify-center px-2 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
                >
                  <Plus size={16} className="text-blue-600" />
                  <span>New Slide</span>
                </button>
              </div>

              {/* Quick Text / Font Controls */}
              <div className="flex items-center gap-1.5 border-r border-slate-200 pr-3">
                <button
                  onClick={handleInsertText}
                  className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-100 cursor-pointer font-medium"
                >
                  <Type size={15} /> Text Box
                </button>

                {selectedElement?.type === 'text' && currentSlide && (
                  <>
                    <div className="flex items-center border border-slate-200 rounded overflow-hidden">
                      <button
                        onClick={() =>
                          commandManager.execute(updateElementStyleCommand, {
                            slideId: currentSlide.id,
                            elementId: selectedElement.id,
                            patch: { fontSize: Math.max(12, selectedElement.fontSize - 2) }
                          })
                        }
                        className="px-1.5 py-0.5 hover:bg-slate-100 cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-2 py-0.5 font-mono min-w-8 text-center text-xs">
                        {selectedElement.fontSize}
                      </span>
                      <button
                        onClick={() =>
                          commandManager.execute(updateElementStyleCommand, {
                            slideId: currentSlide.id,
                            elementId: selectedElement.id,
                            patch: { fontSize: Math.min(96, selectedElement.fontSize + 2) }
                          })
                        }
                        className="px-1.5 py-0.5 hover:bg-slate-100 cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <button
                      onClick={() =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { bold: !selectedElement.bold }
                        })
                      }
                      className={`p-1 rounded cursor-pointer ${
                        selectedElement.bold ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100'
                      }`}
                    >
                      <Bold size={14} />
                    </button>
                    <button
                      onClick={() =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { italic: !selectedElement.italic }
                        })
                      }
                      className={`p-1 rounded cursor-pointer ${
                        selectedElement.italic ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100'
                      }`}
                    >
                      <Italic size={14} />
                    </button>
                    <button
                      onClick={() =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { underline: !selectedElement.underline }
                        })
                      }
                      className={`p-1 rounded cursor-pointer ${
                        selectedElement.underline ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100'
                      }`}
                    >
                      <Underline size={14} />
                    </button>

                    <div className="w-px h-3.5 bg-slate-200 mx-0.5" />

                    <button
                      onClick={() =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { align: 'left' }
                        })
                      }
                      title="Align Left"
                      className={`p-1 rounded cursor-pointer ${
                        selectedElement.align === 'left' ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100'
                      }`}
                    >
                      <AlignLeft size={14} />
                    </button>
                    <button
                      onClick={() =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { align: 'center' }
                        })
                      }
                      title="Align Center"
                      className={`p-1 rounded cursor-pointer ${
                        selectedElement.align === 'center' ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100'
                      }`}
                    >
                      <AlignCenter size={14} />
                    </button>
                    <button
                      onClick={() =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { align: 'right' }
                        })
                      }
                      title="Align Right"
                      className={`p-1 rounded cursor-pointer ${
                        selectedElement.align === 'right' ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100'
                      }`}
                    >
                      <AlignRight size={14} />
                    </button>

                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="color"
                        value={selectedElement.color}
                        onChange={(e) =>
                          commandManager.execute(updateElementStyleCommand, {
                            slideId: currentSlide.id,
                            elementId: selectedElement.id,
                            patch: { color: e.target.value }
                          })
                        }
                        className="w-5 h-5 rounded-full border border-slate-300 cursor-pointer p-0"
                      />
                    </label>
                  </>
                )}
              </div>

              {/* Quick Shapes Picker */}
              <div className="flex items-center gap-1 border-r border-slate-200 pr-3">
                <button
                  onClick={() => handleInsertShape('rect')}
                  title="Rectangle"
                  className="p-1.5 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <Square size={16} />
                </button>
                <button
                  onClick={() => handleInsertShape('ellipse')}
                  title="Circle"
                  className="p-1.5 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <Circle size={16} />
                </button>
                <button
                  onClick={() => handleInsertShape('triangle')}
                  title="Triangle"
                  className="p-1.5 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <Triangle size={16} />
                </button>
                <button
                  onClick={() => handleInsertShape('star')}
                  title="Star"
                  className="p-1.5 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <Star size={16} />
                </button>
                <button
                  onClick={() => handleInsertShape('arrow')}
                  title="Arrow"
                  className="p-1.5 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowRight size={16} />
                </button>
              </div>

              {/* Arrange / Duplicate */}
              {selectedElement && currentSlide && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={handleDuplicateElement}
                    title="Duplicate (Ctrl+D)"
                    className="p-1.5 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    <Copy size={15} />
                  </button>
                  <button
                    onClick={() => {
                      commandManager.execute(deleteElementCommand, {
                        slideId: currentSlide.id,
                        elementId: selectedElement.id
                      });
                      clearSelection();
                    }}
                    title="Delete (Del)"
                    className="p-1.5 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
            </>
          )}

          {/* INSERT TAB */}
          {activeTab === 'insert' && (
            <div className="flex items-center gap-3">
              <button
                onClick={() => commandManager.execute(createSlideCommand, {})}
                className="flex flex-col items-center justify-center px-2 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
              >
                <Plus size={18} className="text-blue-600 mb-0.5" />
                <span>New Slide</span>
              </button>

              <div className="w-px h-8 bg-slate-200" />

              <button
                onClick={handleInsertText}
                className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
              >
                <Type size={18} className="text-slate-700 mb-0.5" />
                <span>Text Box</span>
              </button>

              <button
                onClick={handleInsertImage}
                className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
              >
                <ImageIcon size={18} className="text-emerald-600 mb-0.5" />
                <span>Pictures</span>
              </button>

              <button
                onClick={handleInsertVideo}
                className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
              >
                <VideoIcon size={18} className="text-indigo-600 mb-0.5" />
                <span>Video</span>
              </button>

              <div className="relative">
                <button
                  onClick={() => setIsShapePickerOpen(!isShapePickerOpen)}
                  className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
                >
                  <Square size={18} className="text-blue-600 mb-0.5" />
                  <span className="flex items-center gap-0.5">
                    Shapes <ChevronDown size={10} />
                  </span>
                </button>

                {isShapePickerOpen && (
                  <div className="absolute left-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl p-2 grid grid-cols-5 gap-2 z-50">
                    <button
                      onClick={() => handleInsertShape('rect')}
                      className="p-2 hover:bg-blue-50 rounded cursor-pointer"
                      title="Rectangle"
                    >
                      <Square size={20} className="text-blue-600" />
                    </button>
                    <button
                      onClick={() => handleInsertShape('ellipse')}
                      className="p-2 hover:bg-blue-50 rounded cursor-pointer"
                      title="Circle"
                    >
                      <Circle size={20} className="text-blue-600" />
                    </button>
                    <button
                      onClick={() => handleInsertShape('triangle')}
                      className="p-2 hover:bg-blue-50 rounded cursor-pointer"
                      title="Triangle"
                    >
                      <Triangle size={20} className="text-blue-600" />
                    </button>
                    <button
                      onClick={() => handleInsertShape('star')}
                      className="p-2 hover:bg-blue-50 rounded cursor-pointer"
                      title="Star"
                    >
                      <Star size={20} className="text-blue-600" />
                    </button>
                    <button
                      onClick={() => handleInsertShape('arrow')}
                      className="p-2 hover:bg-blue-50 rounded cursor-pointer"
                      title="Arrow"
                    >
                      <ArrowRight size={20} className="text-blue-600" />
                    </button>
                  </div>
                )}
              </div>

              <div className="w-px h-8 bg-slate-200" />

              <button
                onClick={() => alert('Tables will be fully editable in Phase 2!')}
                className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
              >
                <TableIcon size={18} className="text-slate-600 mb-0.5" />
                <span>Table</span>
              </button>

              <button
                onClick={() => alert('Audio elements are supported via audio element in Phase 2!')}
                className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
              >
                <Music size={18} className="text-slate-600 mb-0.5" />
                <span>Audio</span>
              </button>
            </div>
          )}

          {/* DESIGN TAB */}
          {activeTab === 'design' && (
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Themes:
              </span>
              <div className="flex items-center gap-2">
                {THEME_PRESETS.map((t) => (
                  <button
                    key={t.name}
                    onClick={() => handleApplyTheme(t)}
                    title={t.name}
                    className="flex flex-col items-center gap-1 p-1 rounded-md border border-slate-200 hover:border-blue-500 transition cursor-pointer"
                  >
                    <div
                      className="w-12 h-7 rounded border border-black/10 flex items-center justify-center"
                      style={{ backgroundColor: t.bg }}
                    >
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: t.primary }} />
                    </div>
                    <span className="text-[10px] text-slate-600">{t.name.split(' ')[0]}</span>
                  </button>
                ))}
              </div>

              <div className="w-px h-8 bg-slate-200 mx-1" />

              {/* Background Color Picker */}
              {currentSlide && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer font-medium">
                  <Palette size={16} className="text-slate-600" />
                  Background
                  <input
                    type="color"
                    value={currentSlide.background}
                    onChange={(e) => {
                      const slidesMap = commandManager.doc.getMap('slides');
                      const slideMap = slidesMap.get(currentSlide.id) as any;
                      if (slideMap) {
                        slideMap.set('background', e.target.value);
                      }
                    }}
                    className="w-6 h-6 rounded border border-slate-300 cursor-pointer p-0"
                  />
                </label>
              )}
            </div>
          )}

          {/* TRANSITIONS TAB */}
          {activeTab === 'transitions' && (
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Slide Transition:
              </span>
              {(['none', 'fade', 'push', 'wipe'] as const).map((effect) => (
                <button
                  key={effect}
                  onClick={() => {
                    if (!currentSlide) return;
                    const slidesMap = commandManager.doc.getMap('slides');
                    const slideMap = slidesMap.get(currentSlide.id) as any;
                    if (slideMap) {
                      slideMap.set('transition', effect);
                    }
                  }}
                  className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer capitalize border ${
                    currentSlide?.transition === effect
                      ? 'bg-blue-50 border-blue-600 text-blue-700'
                      : 'border-slate-200 hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  {effect}
                </button>
              ))}

              <div className="w-px h-8 bg-slate-200" />

              <button
                onClick={() => {
                  const effect = currentSlide?.transition ?? 'fade';
                  const slidesMap = commandManager.doc.getMap('slides');
                  commandManager.doc.transact(() => {
                    deck.slideOrder.forEach((sid) => {
                      const sm = slidesMap.get(sid) as any;
                      if (sm) sm.set('transition', effect);
                    });
                  }, 'apply-all-transitions');
                  alert(`Applied '${effect}' transition to all slides!`);
                }}
                className="px-3 py-1.5 rounded text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
              >
                Apply to All
              </button>
            </div>
          )}

          {/* VIEW TAB */}
          {activeTab === 'view' && (
            <div className="flex items-center gap-3">
              <button
                onClick={() => setZoom(1)}
                className="px-3 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
              >
                Fit to Screen
              </button>
              <button
                onClick={() => setZoom(0.5)}
                className="px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                50%
              </button>
              <button
                onClick={() => setZoom(1)}
                className="px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                100%
              </button>
              <button
                onClick={() => setZoom(1.5)}
                className="px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                150%
              </button>
            </div>
          )}

          {/* FORMAT CONTEXTUAL TAB */}
          {activeTab === 'format' && selectedElement && currentSlide && (
            <div className="flex items-center gap-3">
              {selectedElement.type === 'shape' && (
                <>
                  <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                    Fill
                    <input
                      type="color"
                      value={selectedElement.fill}
                      onChange={(e) =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { fill: e.target.value }
                        })
                      }
                      className="w-5 h-5 rounded-full border border-slate-300 cursor-pointer p-0"
                    />
                  </label>

                  <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                    Border
                    <input
                      type="color"
                      value={selectedElement.stroke}
                      onChange={(e) =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { stroke: e.target.value }
                        })
                      }
                      className="w-5 h-5 rounded-full border border-slate-300 cursor-pointer p-0"
                    />
                  </label>

                  <select
                    value={selectedElement.strokeWidth}
                    onChange={(e) =>
                      commandManager.execute(updateElementStyleCommand, {
                        slideId: currentSlide.id,
                        elementId: selectedElement.id,
                        patch: { strokeWidth: Number(e.target.value) }
                      })
                    }
                    className="bg-white border border-slate-200 rounded px-2 py-1 text-xs"
                  >
                    <option value={0}>0 px Border</option>
                    <option value={1}>1 px Border</option>
                    <option value={2}>2 px Border</option>
                    <option value={4}>4 px Border</option>
                  </select>

                  <select
                    value={selectedElement.cornerRadius}
                    onChange={(e) =>
                      commandManager.execute(updateElementStyleCommand, {
                        slideId: currentSlide.id,
                        elementId: selectedElement.id,
                        patch: { cornerRadius: Number(e.target.value) }
                      })
                    }
                    className="bg-white border border-slate-200 rounded px-2 py-1 text-xs"
                  >
                    <option value={0}>Square (0px)</option>
                    <option value={8}>Rounded (8px)</option>
                    <option value={16}>Pill (16px)</option>
                  </select>
                </>
              )}

              <div className="w-px h-8 bg-slate-200" />

              <button
                onClick={() =>
                  commandManager.execute(reorderElementZCommand, {
                    slideId: currentSlide.id,
                    elementId: selectedElement.id,
                    direction: 'front'
                  })
                }
                className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
              >
                Bring to Front
              </button>
              <button
                onClick={() =>
                  commandManager.execute(reorderElementZCommand, {
                    slideId: currentSlide.id,
                    elementId: selectedElement.id,
                    direction: 'back'
                  })
                }
                className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
              >
                Send to Back
              </button>

              <button
                onClick={handleDuplicateElement}
                className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer flex items-center gap-1"
              >
                <Copy size={13} /> Duplicate
              </button>

              <button
                onClick={() => {
                  commandManager.execute(deleteElementCommand, {
                    slideId: currentSlide.id,
                    elementId: selectedElement.id
                  });
                  clearSelection();
                }}
                className="p-1 rounded text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>

        {/* Zoom Controls at Far Right */}
        <div className="flex items-center gap-1 border-l border-slate-200 pl-3">
          <button
            onClick={() => setZoom(zoom - 0.1)}
            title="Zoom Out"
            className="p-1.5 rounded hover:bg-slate-100 cursor-pointer text-slate-600"
          >
            <ZoomOut size={15} />
          </button>
          <span className="font-mono text-xs w-10 text-center text-slate-700">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(zoom + 0.1)}
            title="Zoom In"
            className="p-1.5 rounded hover:bg-slate-100 cursor-pointer text-slate-600"
          >
            <ZoomIn size={15} />
          </button>
        </div>
      </div>
    </header>
  );
};
