import React, { useState, useEffect } from 'react';
import type { Deck, SlideElement } from '@deckforge/doc-model';
import {
  CommandManager,
  createElementCommand,
  deleteElementCommand,
  updateElementStyleCommand,
  reorderElementZCommand,
  createSlideCommand
} from '@deckforge/commands';
import {
  ActionFeedback,
  runExportPdf,
  runExportPngZip,
  runExportPptx,
  runImportPptx,
  runOpenDeck,
  runSaveDeckProject
} from '../../export/deckExportActions.js';
import { usePlatform } from '../../context/PlatformContext.js';
import { useEditorUIStore } from '../../state/editorStore.js';
import {
  THEME_PRESETS,
  FONT_FAMILIES,
  FONT_SIZES,
  STOCK_IMAGES,
  SLIDE_LAYOUT_PRESETS,
  ThemePreset
} from './constants.js';
import {
  Type,
  Square,
  Circle,
  Triangle,
  Star,
  ArrowRight,
  Diamond,
  Hexagon,
  MessageSquare,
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
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Copy,
  Play,
  CheckCircle2,
  ChevronDown,
  Palette,
  Plus,
  MousePointer,
  PenTool,
  Highlighter,
  Eraser,
  FileText,
  Sparkles,
  Rocket,
  Target,
  BarChart2,
  Lightbulb,
  Globe,
  Heart,
  Trophy,
  Download,
  Printer,
  FileDown,
  FileArchive,
  Presentation,
  FileUp,
  List,
  ListOrdered,
  Loader2,
  AlertCircle,
  X,
  BookOpen,
  Mic
} from 'lucide-react';

export type RibbonTab = 'file' | 'home' | 'insert' | 'draw' | 'design' | 'transitions' | 'view' | 'format';

export interface ToolbarProps {
  deck: Deck;
  commandManager: CommandManager;
  onDeckLoaded?: (newDeck: Deck) => void;
  onOpenAIPresenter?: () => void;
  onOpenLibrary?: () => void;
  onLaunchAIPresent?: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  deck,
  commandManager,
  onDeckLoaded,
  onOpenAIPresenter,
  onOpenLibrary,
  onLaunchAIPresent
}) => {
  const platform = usePlatform();
  const [activeTab, setActiveTab] = useState<RibbonTab>('home');
  const [isFileMenuOpen, setIsFileMenuOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);
  const [isShapePickerOpen, setIsShapePickerOpen] = useState(false);
  const [isPictureMenuOpen, setIsPictureMenuOpen] = useState(false);
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [isTablePickerOpen, setIsTablePickerOpen] = useState(false);
  const [tableHoverGrid, setTableHoverGrid] = useState<{ r: number; c: number }>({ r: 2, c: 2 });
  const [isIconsPickerOpen, setIsIconsPickerOpen] = useState(false);
  const [isLayoutPickerOpen, setIsLayoutPickerOpen] = useState(false);
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);

  const {
    selectedSlideId,
    selectedElementIds,
    setSelectedElementIds,
    zoom,
    setZoom,
    clearSelection,
    setIsPresenting,
    copiedElements,
    setCopiedElements,
    activeTool,
    setActiveTool,
    penColor,
    setPenColor,
    setPenWidth,
    showNotesPane,
    toggleNotesPane
  } = useEditorUIStore();

  const [canUndo, setCanUndo] = useState(() => commandManager.canUndo());
  const [canRedo, setCanRedo] = useState(() => commandManager.canRedo());

  // Keep Undo and Redo states reactively synchronized with Yjs undoManager
  useEffect(() => {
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

  // Close dropdown menus on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFileMenuOpen(false);
        setIsExportMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentSlide = selectedSlideId ? deck.slides[selectedSlideId] : undefined;
  const selectedElement: SlideElement | undefined =
    selectedElementIds.length === 1 && currentSlide
      ? currentSlide.elements[selectedElementIds[0]!]
      : undefined;

  // Insert Text Box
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
        w: 380,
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
        strikethrough: false,
        align: 'left',
        verticalAlign: 'top'
      }
    });
    setSelectedElementIds([newId]);
  };

  // Insert Shape
  const handleInsertShape = (
    shapeType: 'rect' | 'ellipse' | 'triangle' | 'star' | 'arrow' | 'diamond' | 'hexagon' | 'callout'
  ) => {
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
        cornerRadius: shapeType === 'rect' ? 8 : shapeType === 'callout' ? 12 : 0
      }
    });
    setSelectedElementIds([newId]);
  };

  // Insert Local Device Image (Robust FileReader Data URL)
  const handleInsertLocalImage = async () => {
    if (!selectedSlideId) return;
    setIsPictureMenuOpen(false);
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
          x: 200,
          y: 90,
          w: 440,
          h: 290,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: false,
          fit: 'contain',
          borderRadius: 0,
          borderColor: 'transparent',
          borderWidth: 0
        }
      });
      setSelectedElementIds([newId]);
    };
    reader.readAsDataURL(blob);
  };

  // Insert Stock Photo from Curated Gallery
  const handleInsertStockPhoto = (url: string, name: string) => {
    if (!selectedSlideId) return;
    setIsStockModalOpen(false);
    setIsPictureMenuOpen(false);
    const newId = 'el-' + Math.random().toString(36).substring(2, 9);
    commandManager.execute(createElementCommand, {
      slideId: selectedSlideId,
      element: {
        id: newId,
        type: 'image',
        name,
        src: url,
        x: 180,
        y: 80,
        w: 480,
        h: 320,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        locked: false,
        hidden: false,
        fit: 'cover',
        borderRadius: 8,
        borderColor: 'transparent',
        borderWidth: 0
      }
    });
    setSelectedElementIds([newId]);
  };

  // Insert Image from Web URL
  const handleInsertImageByUrl = () => {
    if (!selectedSlideId) return;
    setIsPictureMenuOpen(false);
    const url = prompt(
      'Enter Image URL:',
      'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=800&q=80'
    );
    if (!url) return;

    const newId = 'el-' + Math.random().toString(36).substring(2, 9);
    commandManager.execute(createElementCommand, {
      slideId: selectedSlideId,
      element: {
        id: newId,
        type: 'image',
        name: 'Web Image',
        src: url,
        x: 200,
        y: 100,
        w: 440,
        h: 280,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        locked: false,
        hidden: false,
        fit: 'contain',
        borderRadius: 0,
        borderColor: 'transparent',
        borderWidth: 0
      }
    });
    setSelectedElementIds([newId]);
  };

  // Insert Table
  const handleInsertTable = (rows: number, cols: number) => {
    if (!selectedSlideId) return;
    setIsTablePickerOpen(false);
    const newId = 'el-' + Math.random().toString(36).substring(2, 9);

    const data: string[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: string[] = [];
      for (let c = 0; c < cols; c++) {
        row.push(r === 0 ? `Header ${c + 1}` : `Item ${r},${c + 1}`);
      }
      data.push(row);
    }

    commandManager.execute(createElementCommand, {
      slideId: selectedSlideId,
      element: {
        id: newId,
        type: 'table',
        name: `Table (${rows}×${cols})`,
        x: 180,
        y: 120,
        w: 520,
        h: Math.max(120, rows * 42),
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        locked: false,
        hidden: false,
        rows,
        cols,
        data,
        headerRow: true,
        striped: true,
        borderColor: '#cbd5e1',
        headerBg: '#2563eb',
        headerColor: '#ffffff'
      }
    });
    setSelectedElementIds([newId]);
  };

  // Insert Video
  const handleInsertVideo = () => {
    if (!selectedSlideId) return;
    const url = prompt('Enter video URL (MP4 or WebM):', 'https://www.w3schools.com/html/mov_bbb.mp4');
    if (!url) return;

    const newId = 'el-' + Math.random().toString(36).substring(2, 9);
    commandManager.execute(createElementCommand, {
      slideId: selectedSlideId,
      element: {
        id: newId,
        type: 'video',
        name: 'Video Player',
        src: url,
        x: 180,
        y: 100,
        w: 520,
        h: 290,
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
    setSelectedElementIds([newId]);
  };

  // Insert Audio
  const handleInsertAudio = () => {
    if (!selectedSlideId) return;
    const url = prompt(
      'Enter Audio URL (MP3 or WAV):',
      'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3'
    );
    if (!url) return;

    const newId = 'el-' + Math.random().toString(36).substring(2, 9);
    commandManager.execute(createElementCommand, {
      slideId: selectedSlideId,
      element: {
        id: newId,
        type: 'audio',
        name: 'Audio Player',
        src: url,
        x: 240,
        y: 200,
        w: 380,
        h: 54,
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
    setSelectedElementIds([newId]);
  };

  // Insert Vector Icon
  const handleInsertIcon = (
    _iconName: string,
    shapeType: 'rect' | 'ellipse' | 'triangle' | 'star' | 'arrow' | 'diamond' | 'hexagon' | 'callout'
  ) => {
    if (!selectedSlideId) return;
    setIsIconsPickerOpen(false);
    handleInsertShape(shapeType);
  };

  // Slide Layout Template Application
  const handleApplySlideLayout = (layoutId: string) => {
    if (!selectedSlideId || !currentSlide) return;
    setIsLayoutPickerOpen(false);

    // Clear existing elements on current slide and insert template elements
    commandManager.doc.transact(() => {
      const slidesMap = commandManager.doc.getMap('slides');
      const slideMap = slidesMap.get(selectedSlideId) as any;
      if (!slideMap) return;
      const elementsMap = slideMap.get('elements') as any;
      elementsMap.clear();

      if (layoutId === 'title') {
        commandManager.execute(createElementCommand, {
          slideId: selectedSlideId,
          element: {
            type: 'text',
            name: 'Title',
            x: 80,
            y: 150,
            w: 800,
            h: 90,
            rotation: 0,
            flipX: false,
            flipY: false,
            opacity: 1,
            locked: false,
            hidden: false,
            content: 'Presentation Title',
            fontSize: 48,
            fontFamily: 'Inter',
            color: '#0f172a',
            bold: true,
            italic: false,
            underline: false,
            strikethrough: false,
            align: 'center',
            verticalAlign: 'middle'
          }
        });
        commandManager.execute(createElementCommand, {
          slideId: selectedSlideId,
          element: {
            type: 'text',
            name: 'Subtitle',
            x: 120,
            y: 260,
            w: 720,
            h: 50,
            rotation: 0,
            flipX: false,
            flipY: false,
            opacity: 1,
            locked: false,
            hidden: false,
            content: 'Add your presentation subtitle here',
            fontSize: 22,
            fontFamily: 'Inter',
            color: '#64748b',
            bold: false,
            italic: false,
            underline: false,
            strikethrough: false,
            align: 'center',
            verticalAlign: 'middle'
          }
        });
      } else if (layoutId === 'title_content') {
        commandManager.execute(createElementCommand, {
          slideId: selectedSlideId,
          element: {
            type: 'text',
            name: 'Header',
            x: 60,
            y: 40,
            w: 840,
            h: 60,
            rotation: 0,
            flipX: false,
            flipY: false,
            opacity: 1,
            locked: false,
            hidden: false,
            content: 'Section Title',
            fontSize: 36,
            fontFamily: 'Inter',
            color: '#0f172a',
            bold: true,
            italic: false,
            underline: false,
            strikethrough: false,
            align: 'left',
            verticalAlign: 'middle'
          }
        });
        commandManager.execute(createElementCommand, {
          slideId: selectedSlideId,
          element: {
            type: 'text',
            name: 'Content',
            x: 60,
            y: 130,
            w: 840,
            h: 340,
            rotation: 0,
            flipX: false,
            flipY: false,
            opacity: 1,
            locked: false,
            hidden: false,
            content: '• Key takeaway point one\n• Supporting evidence and metric\n• Next steps and action plan',
            fontSize: 24,
            fontFamily: 'Inter',
            color: '#334155',
            bold: false,
            italic: false,
            underline: false,
            strikethrough: false,
            align: 'left',
            verticalAlign: 'top'
          }
        });
      } else if (layoutId === 'two_column') {
        commandManager.execute(createElementCommand, {
          slideId: selectedSlideId,
          element: {
            type: 'text',
            name: 'Header',
            x: 60,
            y: 40,
            w: 840,
            h: 60,
            rotation: 0,
            flipX: false,
            flipY: false,
            opacity: 1,
            locked: false,
            hidden: false,
            content: 'Comparison Overview',
            fontSize: 36,
            fontFamily: 'Inter',
            color: '#0f172a',
            bold: true,
            italic: false,
            underline: false,
            strikethrough: false,
            align: 'left',
            verticalAlign: 'middle'
          }
        });
        commandManager.execute(createElementCommand, {
          slideId: selectedSlideId,
          element: {
            type: 'text',
            name: 'Column 1',
            x: 60,
            y: 130,
            w: 400,
            h: 340,
            rotation: 0,
            flipX: false,
            flipY: false,
            opacity: 1,
            locked: false,
            hidden: false,
            content: 'Option A\n\n• Primary advantage\n• Faster deployment\n• Reduced operational cost',
            fontSize: 20,
            fontFamily: 'Inter',
            color: '#1e293b',
            bold: false,
            italic: false,
            underline: false,
            strikethrough: false,
            align: 'left',
            verticalAlign: 'top'
          }
        });
        commandManager.execute(createElementCommand, {
          slideId: selectedSlideId,
          element: {
            type: 'text',
            name: 'Column 2',
            x: 500,
            y: 130,
            w: 400,
            h: 340,
            rotation: 0,
            flipX: false,
            flipY: false,
            opacity: 1,
            locked: false,
            hidden: false,
            content: 'Option B\n\n• High customizability\n• Enterprise security model\n• Dedicated support tier',
            fontSize: 20,
            fontFamily: 'Inter',
            color: '#1e293b',
            bold: false,
            italic: false,
            underline: false,
            strikethrough: false,
            align: 'left',
            verticalAlign: 'top'
          }
        });
      }
    }, 'apply-layout');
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

  const handleDuplicateElement = () => {
    if (!selectedElement || !currentSlide) return;
    const newId = 'el-' + Math.random().toString(36).substring(2, 9);
    commandManager.execute(createElementCommand, {
      slideId: currentSlide.id,
      element: {
        ...selectedElement,
        id: newId,
        x: selectedElement.x + 20,
        y: selectedElement.y + 20
      }
    });
    setSelectedElementIds([newId]);
  };

  // Save / Export / Open / Import handlers
  const handleSaveDeck = async () => {
    setIsFileMenuOpen(false);
    setIsExportMenuOpen(false);
    setBusyMessage('Saving .deck project...');
    try {
      const result = await runSaveDeckProject(deck, commandManager.doc, platform);
      setFeedback(result);
    } catch (err) {
      setFeedback({ kind: 'error', message: `Failed to save .deck project: ${(err as Error).message}` });
    } finally {
      setBusyMessage(null);
    }
  };

  const handleExportPptx = async () => {
    setIsFileMenuOpen(false);
    setIsExportMenuOpen(false);
    setBusyMessage('Generating PowerPoint (.pptx)...');
    try {
      const result = await runExportPptx(deck, platform, (current, total) => {
        setBusyMessage(`Exporting PPTX (${current}/${total})...`);
      });
      setFeedback(result);
    } catch (err) {
      setFeedback({ kind: 'error', message: `PowerPoint export failed: ${(err as Error).message}` });
    } finally {
      setBusyMessage(null);
    }
  };

  const handleExportPdf = async () => {
    setIsFileMenuOpen(false);
    setIsExportMenuOpen(false);
    setBusyMessage('Rendering PDF pages...');
    try {
      const result = await runExportPdf(deck, platform, (current, total) => {
        setBusyMessage(`Exporting PDF (${current}/${total})...`);
      });
      setFeedback(result);
    } catch (err) {
      setFeedback({ kind: 'error', message: `PDF export failed: ${(err as Error).message}` });
    } finally {
      setBusyMessage(null);
    }
  };

  const handleExportPngZip = async () => {
    setIsFileMenuOpen(false);
    setIsExportMenuOpen(false);
    setBusyMessage('Exporting slide images...');
    try {
      const result = await runExportPngZip(deck, platform, (current, total) => {
        setBusyMessage(`Capturing PNG (${current}/${total})...`);
      });
      setFeedback(result);
    } catch (err) {
      setFeedback({ kind: 'error', message: `Image zip export failed: ${(err as Error).message}` });
    } finally {
      setBusyMessage(null);
    }
  };

  const handleImportPptx = async () => {
    setIsFileMenuOpen(false);
    setIsExportMenuOpen(false);
    setBusyMessage('Importing PowerPoint (.pptx)...');
    try {
      const result = await runImportPptx(platform);
      if (result.deck && onDeckLoaded) {
        onDeckLoaded(result.deck);
      }
      if (result.feedback) {
        setFeedback(result.feedback);
      }
    } catch (err) {
      setFeedback({ kind: 'error', message: `Failed to import .pptx file: ${(err as Error).message}` });
    } finally {
      setBusyMessage(null);
    }
  };

  const handleOpenDeck = async () => {
    setIsFileMenuOpen(false);
    try {
      const result = await runOpenDeck(platform);
      if (result.deck && onDeckLoaded) {
        onDeckLoaded(result.deck);
      }
      if (result.feedback) {
        setFeedback(result.feedback);
      }
    } catch (err) {
      setFeedback({ kind: 'error', message: `Failed to load .deck file: ${(err as Error).message}` });
    }
  };

  const handleToggleListFormat = (kind: 'bullet' | 'numbered') => {
    if (!selectedElement || selectedElement.type !== 'text' || !currentSlide) return;
    const lines = selectedElement.content.split(/\r?\n/);
    const allBulleted = lines.every((l) => !l.trim() || /^(?:•|-|\*)\s+/.test(l));
    const allNumbered = lines.every((l) => !l.trim() || /^\d+[.)]\s+/.test(l));

    const updated = lines
      .map((line, idx) => {
        const stripped = line.replace(/^(?:•|-|\*|\d+[.)])\s+/, '');
        if (!stripped.trim()) return '';
        if (kind === 'bullet') {
          return allBulleted ? stripped : `• ${stripped}`;
        }
        return allNumbered ? stripped : `${idx + 1}. ${stripped}`;
      })
      .join('\n');

    commandManager.execute(updateElementStyleCommand, {
      slideId: currentSlide.id,
      elementId: selectedElement.id,
      patch: { content: updated }
    });
  };

  // Apply Theme
  const handleApplyTheme = (themePreset: ThemePreset) => {
    const slidesMap = commandManager.doc.getMap('slides');
    commandManager.doc.transact(() => {
      const deckMap = commandManager.doc.getMap('deck');
      deckMap.set('theme', {
        id: themePreset.name.toLowerCase().replace(/\s+/g, '-'),
        name: themePreset.name,
        colors: {
          background: themePreset.bg,
          text: themePreset.text,
          primary: themePreset.primary,
          secondary: themePreset.secondary,
          accent: themePreset.accent
        },
        fonts: { heading: 'Inter', body: 'Inter' }
      });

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
      {/* 1. TOP TITLE BAR (PowerPoint Style) */}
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
            key={deck.id}
            type="text"
            value={deck.title}
            aria-label="Presentation title"
            className="text-xs font-semibold text-slate-700 hover:bg-slate-100 px-2 py-1 rounded transition border border-transparent focus:border-blue-500 focus:bg-white focus:outline-none min-w-[200px]"
            onChange={(e) => {
              const title = e.target.value;
              commandManager.doc.transact(() => {
                const metaMap = commandManager.doc.getMap('deck');
                metaMap.set('title', title);
              }, commandManager.origin);
            }}
          />

          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/60 shadow-xs shrink-0">
            <CheckCircle2 size={13} className="text-emerald-600" />
            <span>Autosaved locally</span>
          </div>

          <div className="hidden md:flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={onOpenAIPresenter}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-700 hover:bg-white hover:text-indigo-700 transition cursor-pointer"
            >
              <Mic size={12} className="text-indigo-600" />
              <span>AI Presenter</span>
            </button>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-700 hover:bg-white hover:text-emerald-700 transition cursor-pointer"
            >
              <BookOpen size={12} className="text-emerald-600" />
              <span>Library</span>
            </button>
          </div>

          {busyMessage && (
            <div
              role="status"
              className="flex items-center gap-1.5 text-[11px] text-blue-700 font-medium bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200"
            >
              <Loader2 size={12} className="animate-spin" />
              <span>{busyMessage}</span>
            </div>
          )}
        </div>

        {/* Top Right: Export Split Button, Speaker Notes, & Present */}
        <div className="flex items-center gap-2">
          <div className="relative inline-flex items-stretch rounded-md shadow-sm">
            <button
              type="button"
              onClick={handleExportPptx}
              disabled={Boolean(busyMessage)}
              aria-label="Download PowerPoint (.pptx)"
              title="Download PowerPoint (.pptx)"
              className="flex items-center gap-1.5 text-xs bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white pl-3 pr-2.5 py-1.5 rounded-l-md font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <Presentation size={14} />
              <span>Download PowerPoint (.pptx)</span>
            </button>

            <span className="w-px bg-orange-500/80" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setIsExportMenuOpen((v) => !v)}
              disabled={Boolean(busyMessage)}
              aria-haspopup="menu"
              aria-expanded={isExportMenuOpen}
              aria-label="More export options"
              title="More export formats (PDF, PNG zip)"
              className="flex items-center justify-center bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white px-2 py-1.5 rounded-r-md transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <ChevronDown size={14} />
            </button>

            {isExportMenuOpen && (
              <div
                role="menu"
                aria-label="More export options"
                className="absolute right-0 top-full mt-1 w-60 bg-white rounded-lg shadow-2xl border border-slate-200 py-1.5 z-50 text-xs"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportPdf}
                  className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 font-medium focus-visible:outline-none focus-visible:bg-slate-100"
                >
                  <FileDown size={15} className="text-rose-600 shrink-0" />
                  <span>Download PDF (.pdf)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportPngZip}
                  className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 font-medium focus-visible:outline-none focus-visible:bg-slate-100"
                >
                  <FileArchive size={15} className="text-indigo-600 shrink-0" />
                  <span>Export as Images (.png zip)</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleNotesPane}
            className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md font-medium border transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              showNotesPane
                ? 'bg-blue-50 text-blue-700 border-blue-300'
                : 'text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <FileText size={13} /> Notes
          </button>

          {onLaunchAIPresent && (
            <button
              type="button"
              onClick={onLaunchAIPresent}
              title="Present live with AI voice & Q&A"
              className="flex items-center gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-md font-semibold shadow-sm transition cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Sparkles size={13} /> AI Present
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsPresenting(true)}
            className="flex items-center gap-1.5 text-xs bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 rounded-md font-semibold shadow-sm transition cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <Play size={13} fill="currentColor" /> Present (F5)
          </button>
        </div>
      </div>

      {/* 2. RIBBON TAB HEADERS */}
      <div className="h-9 px-4 flex items-center gap-1 bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
        {/* File Menu Dropdown Button */}
        <div className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={isFileMenuOpen}
            onClick={() => setIsFileMenuOpen(!isFileMenuOpen)}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition cursor-pointer flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              isFileMenuOpen ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-slate-200 text-slate-800'
            }`}
          >
            File <ChevronDown size={12} />
          </button>

          {/* File Menu Dropdown */}
          {isFileMenuOpen && (
            <div
              role="menu"
              aria-label="File menu"
              className="absolute left-0 top-full mt-1 w-72 bg-white rounded-lg shadow-2xl border border-slate-200 py-2 z-50 text-xs animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/80 mb-1">
                <div className="flex items-center gap-1.5 text-emerald-600 font-semibold text-[11px]">
                  <CheckCircle2 size={13} />
                  <span>Autosaved locally</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 truncate">{deck.title}</div>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  commandManager.execute(createSlideCommand, {});
                  setIsFileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 font-medium focus-visible:outline-none focus-visible:bg-slate-100"
              >
                <Plus size={15} className="text-blue-600" /> New Slide
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleImportPptx}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 font-medium focus-visible:outline-none focus-visible:bg-slate-100"
              >
                <FileUp size={15} className="text-orange-600" /> Open / Import .pptx...
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleOpenDeck}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 focus-visible:outline-none focus-visible:bg-slate-100"
              >
                <FolderOpen size={15} className="text-amber-600" /> Open .deck File...
              </button>

              <div className="border-t border-slate-100 my-1.5" />

              <div className="px-2 pb-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportPptx}
                  className="w-full text-left px-2.5 py-2 rounded-md bg-orange-600 hover:bg-orange-700 text-white flex items-center gap-2.5 cursor-pointer font-semibold shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                >
                  <Presentation size={15} className="text-white shrink-0" />
                  <span>Download PowerPoint (.pptx)</span>
                </button>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={handleExportPdf}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 font-medium focus-visible:outline-none focus-visible:bg-slate-100"
              >
                <FileDown size={15} className="text-rose-600" /> Download PDF (.pdf)
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleExportPngZip}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 font-medium focus-visible:outline-none focus-visible:bg-slate-100"
              >
                <FileArchive size={15} className="text-indigo-600" /> Export as Images (.png zip)
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleSaveDeck}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 font-medium focus-visible:outline-none focus-visible:bg-slate-100"
              >
                <Save size={15} className="text-emerald-600" /> Save .deck Project
              </button>

              <div className="border-t border-slate-100 my-1.5" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsFileMenuOpen(false);
                  window.print();
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 focus-visible:outline-none focus-visible:bg-slate-100"
              >
                <Printer size={15} className="text-slate-600" /> Print...
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const jsonStr = JSON.stringify(deck, null, 2);
                  const blob = new Blob([jsonStr], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${deck.title}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  setIsFileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 focus-visible:outline-none focus-visible:bg-slate-100"
              >
                <Download size={15} className="text-indigo-600" /> Export JSON
              </button>

              <div className="border-t border-slate-100 my-1.5" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsFileMenuOpen(false);
                  setIsInfoModalOpen(true);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2.5 cursor-pointer text-slate-700 focus-visible:outline-none focus-visible:bg-slate-100"
              >
                <FileText size={15} className="text-slate-500" /> Presentation Info
              </button>
            </div>
          )}
        </div>

        {/* Tab Headers */}
        {(['home', 'insert', 'draw', 'design', 'transitions', 'view'] as RibbonTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 rounded transition cursor-pointer capitalize font-medium ${
              activeTab === tab
                ? 'bg-white text-blue-600 font-semibold shadow-xs border border-slate-200/80'
                : 'hover:bg-slate-200/70 text-slate-600'
            }`}
          >
            {tab}
          </button>
        ))}

        {/* Contextual Format Tab when an element is selected */}
        {selectedElement && (
          <button
            onClick={() => setActiveTab('format')}
            className={`px-3 py-1.5 rounded transition cursor-pointer font-semibold capitalize ${
              activeTab === 'format'
                ? 'bg-orange-50 text-orange-700 border border-orange-200 shadow-xs'
                : 'text-orange-600 hover:bg-orange-50/50'
            }`}
          >
            {selectedElement.type === 'shape'
              ? 'Shape Format'
              : selectedElement.type === 'image'
              ? 'Picture Format'
              : selectedElement.type === 'table'
              ? 'Table Format'
              : 'Text Format'}
          </button>
        )}
      </div>

      {/* 3. RIBBON PANEL TOOLBAR CONTENT */}
      <div className="h-16 px-4 flex items-center justify-between bg-white text-xs text-slate-700 overflow-x-auto">
        <div className="flex items-center gap-3">
          {/* ===================== HOME TAB ===================== */}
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
                  className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer text-slate-700"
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
                  title="Redo (Ctrl+Y or Ctrl+Shift+Z)"
                  className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer text-slate-700"
                >
                  <Redo2 size={16} />
                </button>
              </div>

              {/* Clipboard: Cut, Copy, Paste */}
              <div className="flex items-center gap-1 border-r border-slate-200 pr-3">
                <button
                  onClick={handlePaste}
                  disabled={copiedElements.length === 0}
                  title="Paste (Ctrl+V)"
                  className="px-2 py-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer font-medium"
                >
                  Paste
                </button>
                <button
                  onClick={handleCopy}
                  disabled={selectedElementIds.length === 0}
                  title="Copy (Ctrl+C)"
                  className="px-2 py-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                >
                  Copy
                </button>
                <button
                  onClick={handleCut}
                  disabled={selectedElementIds.length === 0}
                  title="Cut (Ctrl+X)"
                  className="px-2 py-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                >
                  Cut
                </button>
              </div>

              {/* Slides: New Slide & Layout */}
              <div className="flex items-center gap-1.5 border-r border-slate-200 pr-3">
                <button
                  onClick={() => commandManager.execute(createSlideCommand, {})}
                  className="flex flex-col items-center justify-center px-2 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
                >
                  <Plus size={16} className="text-blue-600" />
                  <span>New Slide</span>
                </button>

                <div className="relative">
                  <button
                    onClick={() => setIsLayoutPickerOpen(!isLayoutPickerOpen)}
                    className="flex flex-col items-center justify-center px-2 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
                  >
                    <span className="flex items-center gap-0.5">
                      Layout <ChevronDown size={10} />
                    </span>
                  </button>

                  {isLayoutPickerOpen && (
                    <div className="absolute left-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-xl py-1 z-50">
                      {SLIDE_LAYOUT_PRESETS.map((layout) => (
                        <button
                          key={layout.id}
                          onClick={() => handleApplySlideLayout(layout.id)}
                          className="w-full text-left px-3 py-1.5 hover:bg-slate-100 cursor-pointer"
                        >
                          <div className="font-medium text-slate-800">{layout.name}</div>
                          <div className="text-[10px] text-slate-500">{layout.desc}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Font Typography Group */}
              <div className="flex items-center gap-1.5 border-r border-slate-200 pr-3">
                <button
                  onClick={handleInsertText}
                  className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-100 cursor-pointer font-medium mr-1"
                >
                  <Type size={15} /> Text Box
                </button>

                {selectedElement?.type === 'text' && currentSlide && (
                  <>
                    {/* Font Family Picker */}
                    <select
                      value={selectedElement.fontFamily}
                      onChange={(e) =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { fontFamily: e.target.value }
                        })
                      }
                      className="bg-white border border-slate-200 rounded px-2 py-1 text-xs cursor-pointer focus:outline-none"
                    >
                      {FONT_FAMILIES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>

                    {/* Font Size Picker */}
                    <select
                      value={selectedElement.fontSize}
                      onChange={(e) =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { fontSize: Number(e.target.value) }
                        })
                      }
                      className="bg-white border border-slate-200 rounded px-1.5 py-1 text-xs cursor-pointer focus:outline-none"
                    >
                      {FONT_SIZES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    {/* Bold, Italic, Underline, Strikethrough */}
                    <button
                      onClick={() =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { bold: !selectedElement.bold }
                        })
                      }
                      title="Bold (Ctrl+B)"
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
                      title="Italic (Ctrl+I)"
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
                      title="Underline (Ctrl+U)"
                      className={`p-1 rounded cursor-pointer ${
                        selectedElement.underline ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100'
                      }`}
                    >
                      <Underline size={14} />
                    </button>
                    <button
                      onClick={() =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { strikethrough: !selectedElement.strikethrough }
                        })
                      }
                      title="Strikethrough"
                      className={`p-1 rounded cursor-pointer ${
                        selectedElement.strikethrough ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100'
                      }`}
                    >
                      <Strikethrough size={14} />
                    </button>

                    <div className="w-px h-3.5 bg-slate-200 mx-0.5" />

                    {/* Alignments */}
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
                    <button
                      onClick={() =>
                        commandManager.execute(updateElementStyleCommand, {
                          slideId: currentSlide.id,
                          elementId: selectedElement.id,
                          patch: { align: 'justify' }
                        })
                      }
                      title="Justify"
                      className={`p-1 rounded cursor-pointer ${
                        selectedElement.align === 'justify' ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100'
                      }`}
                    >
                      <AlignJustify size={14} />
                    </button>

                    <div className="w-px h-3.5 bg-slate-200 mx-0.5" />

                    {/* Bullet & Numbered List Toggles */}
                    <button
                      type="button"
                      onClick={() => handleToggleListFormat('bullet')}
                      title="Bulleted List"
                      aria-label="Bulleted List"
                      className="p-1 rounded cursor-pointer hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <List size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleListFormat('numbered')}
                      title="Numbered List"
                      aria-label="Numbered List"
                      className="p-1 rounded cursor-pointer hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <ListOrdered size={14} />
                    </button>

                    {/* Text Color */}
                    <label className="flex items-center gap-1 cursor-pointer" title="Font Color">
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

              {/* Quick Shapes */}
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

              {/* Duplicate & Delete */}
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

          {/* ===================== INSERT TAB ===================== */}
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

              {/* Pictures Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setIsPictureMenuOpen(!isPictureMenuOpen)}
                  className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
                >
                  <ImageIcon size={18} className="text-emerald-600 mb-0.5" />
                  <span className="flex items-center gap-0.5">
                    Pictures <ChevronDown size={10} />
                  </span>
                </button>

                {isPictureMenuOpen && (
                  <div className="absolute left-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-xl py-1 z-50">
                    <button
                      onClick={handleInsertLocalImage}
                      className="w-full text-left px-3 py-1.5 hover:bg-slate-100 cursor-pointer"
                    >
                      This Device (Local)...
                    </button>
                    <button
                      onClick={() => {
                        setIsPictureMenuOpen(false);
                        setIsStockModalOpen(true);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-slate-100 cursor-pointer"
                    >
                      Stock Photos...
                    </button>
                    <button
                      onClick={handleInsertImageByUrl}
                      className="w-full text-left px-3 py-1.5 hover:bg-slate-100 cursor-pointer"
                    >
                      From Web URL...
                    </button>
                  </div>
                )}
              </div>

              {/* Video */}
              <button
                onClick={handleInsertVideo}
                className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
              >
                <VideoIcon size={18} className="text-indigo-600 mb-0.5" />
                <span>Video</span>
              </button>

              {/* Audio */}
              <button
                onClick={handleInsertAudio}
                className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
              >
                <Music size={18} className="text-pink-600 mb-0.5" />
                <span>Audio</span>
              </button>

              {/* Table Grid Picker */}
              <div className="relative">
                <button
                  onClick={() => setIsTablePickerOpen(!isTablePickerOpen)}
                  className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
                >
                  <TableIcon size={18} className="text-blue-600 mb-0.5" />
                  <span className="flex items-center gap-0.5">
                    Table <ChevronDown size={10} />
                  </span>
                </button>

                {isTablePickerOpen && (
                  <div className="absolute left-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl p-3 z-50">
                    <div className="text-[11px] font-semibold text-slate-700 mb-2">
                      Insert Table ({tableHoverGrid.r}×{tableHoverGrid.c})
                    </div>
                    <div className="grid grid-cols-6 gap-1 mb-2">
                      {Array.from({ length: 6 }).map((_, r) =>
                        Array.from({ length: 6 }).map((_, c) => {
                          const isHighlighted = r < tableHoverGrid.r && c < tableHoverGrid.c;
                          return (
                            <div
                              key={`${r}-${c}`}
                              onMouseEnter={() => setTableHoverGrid({ r: r + 1, c: c + 1 })}
                              onClick={() => handleInsertTable(r + 1, c + 1)}
                              className={`w-4 h-4 border rounded cursor-pointer transition ${
                                isHighlighted ? 'bg-blue-500 border-blue-600' : 'bg-slate-100 border-slate-300'
                              }`}
                            />
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Shapes Gallery */}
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
                  <div className="absolute left-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl p-3 w-64 z-50">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Basic Shapes
                    </div>
                    <div className="grid grid-cols-4 gap-2 mb-3">
                      <button
                        onClick={() => handleInsertShape('rect')}
                        className="p-1.5 hover:bg-blue-50 rounded flex flex-col items-center text-[10px]"
                      >
                        <Square size={18} className="text-blue-600" />
                        <span>Rect</span>
                      </button>
                      <button
                        onClick={() => handleInsertShape('ellipse')}
                        className="p-1.5 hover:bg-blue-50 rounded flex flex-col items-center text-[10px]"
                      >
                        <Circle size={18} className="text-blue-600" />
                        <span>Circle</span>
                      </button>
                      <button
                        onClick={() => handleInsertShape('triangle')}
                        className="p-1.5 hover:bg-blue-50 rounded flex flex-col items-center text-[10px]"
                      >
                        <Triangle size={18} className="text-blue-600" />
                        <span>Triangle</span>
                      </button>
                      <button
                        onClick={() => handleInsertShape('diamond')}
                        className="p-1.5 hover:bg-blue-50 rounded flex flex-col items-center text-[10px]"
                      >
                        <Diamond size={18} className="text-blue-600" />
                        <span>Diamond</span>
                      </button>
                    </div>

                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Symbols & Callouts
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      <button
                        onClick={() => handleInsertShape('star')}
                        className="p-1.5 hover:bg-blue-50 rounded flex flex-col items-center text-[10px]"
                      >
                        <Star size={18} className="text-blue-600" />
                        <span>Star</span>
                      </button>
                      <button
                        onClick={() => handleInsertShape('arrow')}
                        className="p-1.5 hover:bg-blue-50 rounded flex flex-col items-center text-[10px]"
                      >
                        <ArrowRight size={18} className="text-blue-600" />
                        <span>Arrow</span>
                      </button>
                      <button
                        onClick={() => handleInsertShape('hexagon')}
                        className="p-1.5 hover:bg-blue-50 rounded flex flex-col items-center text-[10px]"
                      >
                        <Hexagon size={18} className="text-blue-600" />
                        <span>Hexagon</span>
                      </button>
                      <button
                        onClick={() => handleInsertShape('callout')}
                        className="p-1.5 hover:bg-blue-50 rounded flex flex-col items-center text-[10px]"
                      >
                        <MessageSquare size={18} className="text-blue-600" />
                        <span>Callout</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Vector Icons Gallery */}
              <div className="relative">
                <button
                  onClick={() => setIsIconsPickerOpen(!isIconsPickerOpen)}
                  className="flex flex-col items-center justify-center px-2.5 py-1 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
                >
                  <Sparkles size={18} className="text-amber-500 mb-0.5" />
                  <span className="flex items-center gap-0.5">
                    Icons <ChevronDown size={10} />
                  </span>
                </button>

                {isIconsPickerOpen && (
                  <div className="absolute left-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl p-3 w-56 z-50">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Presentation Icons
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      <button
                        onClick={() => handleInsertIcon('rocket', 'arrow')}
                        className="p-2 hover:bg-slate-100 rounded text-slate-700 flex justify-center"
                        title="Rocket"
                      >
                        <Rocket size={18} />
                      </button>
                      <button
                        onClick={() => handleInsertIcon('target', 'diamond')}
                        className="p-2 hover:bg-slate-100 rounded text-slate-700 flex justify-center"
                        title="Target"
                      >
                        <Target size={18} />
                      </button>
                      <button
                        onClick={() => handleInsertIcon('chart', 'rect')}
                        className="p-2 hover:bg-slate-100 rounded text-slate-700 flex justify-center"
                        title="Chart"
                      >
                        <BarChart2 size={18} />
                      </button>
                      <button
                        onClick={() => handleInsertIcon('lightbulb', 'star')}
                        className="p-2 hover:bg-slate-100 rounded text-slate-700 flex justify-center"
                        title="Idea"
                      >
                        <Lightbulb size={18} />
                      </button>
                      <button
                        onClick={() => handleInsertIcon('globe', 'ellipse')}
                        className="p-2 hover:bg-slate-100 rounded text-slate-700 flex justify-center"
                        title="Global"
                      >
                        <Globe size={18} />
                      </button>
                      <button
                        onClick={() => handleInsertIcon('heart', 'callout')}
                        className="p-2 hover:bg-slate-100 rounded text-slate-700 flex justify-center"
                        title="Heart"
                      >
                        <Heart size={18} />
                      </button>
                      <button
                        onClick={() => handleInsertIcon('trophy', 'star')}
                        className="p-2 hover:bg-slate-100 rounded text-slate-700 flex justify-center"
                        title="Trophy"
                      >
                        <Trophy size={18} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===================== DRAW TAB (Matching User's Screenshot) ===================== */}
          {activeTab === 'draw' && (
            <div className="flex items-center gap-3">
              <button
                onClick={() => setActiveTool('select')}
                className={`flex flex-col items-center justify-center px-2.5 py-1 rounded cursor-pointer text-[11px] ${
                  activeTool === 'select' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'hover:bg-slate-100'
                }`}
              >
                <MousePointer size={18} className="mb-0.5" />
                <span>Select</span>
              </button>

              <button
                onClick={() => {
                  setActiveTool('pen');
                  setPenColor('#0f172a');
                  setPenWidth(3);
                }}
                className={`flex flex-col items-center justify-center px-2.5 py-1 rounded cursor-pointer text-[11px] ${
                  activeTool === 'pen' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'hover:bg-slate-100'
                }`}
              >
                <PenTool size={18} className="mb-0.5" />
                <span>Draw Pen</span>
              </button>

              <button
                onClick={() => {
                  setActiveTool('highlighter');
                  setPenColor('#facc15');
                  setPenWidth(14);
                }}
                className={`flex flex-col items-center justify-center px-2.5 py-1 rounded cursor-pointer text-[11px] ${
                  activeTool === 'highlighter' ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'hover:bg-slate-100'
                }`}
              >
                <Highlighter size={18} className="mb-0.5" />
                <span>Highlighter</span>
              </button>

              <button
                onClick={() => setActiveTool('eraser')}
                className={`flex flex-col items-center justify-center px-2.5 py-1 rounded cursor-pointer text-[11px] ${
                  activeTool === 'eraser' ? 'bg-red-50 text-red-700 border border-red-200' : 'hover:bg-slate-100'
                }`}
              >
                <Eraser size={18} className="mb-0.5" />
                <span>Eraser</span>
              </button>

              <div className="w-px h-8 bg-slate-200 mx-1" />

              {/* Color Pens Palette */}
              <div className="flex items-center gap-2">
                {[
                  { color: '#0f172a', name: 'Black' },
                  { color: '#2563eb', name: 'Blue' },
                  { color: '#dc2626', name: 'Red' },
                  { color: '#16a34a', name: 'Green' }
                ].map((p) => (
                  <button
                    key={p.color}
                    onClick={() => {
                      setActiveTool('pen');
                      setPenColor(p.color);
                    }}
                    title={p.name}
                    className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                      activeTool === 'pen' && penColor === p.color ? 'border-blue-600 scale-110 shadow-sm' : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: p.color }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* ===================== DESIGN TAB (Matching User's Screenshot) ===================== */}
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
                      className="w-12 h-7 rounded border border-black/10 flex items-center justify-center shadow-xs"
                      style={{ backgroundColor: t.bg }}
                    >
                      <div className="w-3 h-3 rounded-full shadow-xs" style={{ backgroundColor: t.primary }} />
                    </div>
                    <span className="text-[10px] text-slate-600 font-medium">{t.name.split(' ')[0]}</span>
                  </button>
                ))}
              </div>

              <div className="w-px h-8 bg-slate-200 mx-1" />

              {/* Slide Background Color Picker */}
              {currentSlide && (
                <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer font-medium">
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

          {/* ===================== TRANSITIONS TAB (Matching User's Screenshot) ===================== */}
          {activeTab === 'transitions' && (
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  alert(`Previewing '${currentSlide?.transition ?? 'fade'}' transition on slide!`);
                }}
                className="px-2.5 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer flex items-center gap-1"
              >
                <Play size={12} fill="currentColor" /> Preview
              </button>

              <div className="w-px h-8 bg-slate-200" />

              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Effect:
              </span>

              {(['none', 'fade', 'push', 'wipe', 'morph', 'zoom'] as const).map((effect) => (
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
                  className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer capitalize border transition ${
                    (currentSlide?.transition ?? 'none') === effect
                      ? 'bg-blue-50 border-blue-600 text-blue-700 shadow-xs'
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

          {/* ===================== VIEW TAB ===================== */}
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
              <button
                onClick={() => setZoom(2)}
                className="px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                200%
              </button>

              <div className="w-px h-8 bg-slate-200" />

              <button
                onClick={toggleNotesPane}
                className={`px-3 py-1.5 rounded font-medium cursor-pointer border ${
                  showNotesPane
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'border-slate-200 hover:bg-slate-100 text-slate-700'
                }`}
              >
                Toggle Speaker Notes
              </button>
            </div>
          )}

          {/* ===================== FORMAT CONTEXTUAL TAB ===================== */}
          {activeTab === 'format' && selectedElement && currentSlide && (
            <div className="flex items-center gap-3">
              {/* Shape controls */}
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
                    <option value={0}>No Border</option>
                    <option value={1}>1px Border</option>
                    <option value={2}>2px Border</option>
                    <option value={4}>4px Border</option>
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
                    <option value={0}>Sharp (0px)</option>
                    <option value={8}>Rounded (8px)</option>
                    <option value={16}>Pill (16px)</option>
                  </select>
                </>
              )}

              {/* Image controls */}
              {selectedElement.type === 'image' && (
                <>
                  <select
                    value={selectedElement.fit}
                    onChange={(e) =>
                      commandManager.execute(updateElementStyleCommand, {
                        slideId: currentSlide.id,
                        elementId: selectedElement.id,
                        patch: { fit: e.target.value }
                      })
                    }
                    className="bg-white border border-slate-200 rounded px-2 py-1 text-xs"
                  >
                    <option value="contain">Fit: Contain</option>
                    <option value="cover">Fit: Cover</option>
                    <option value="fill">Fit: Stretch</option>
                  </select>

                  <select
                    value={selectedElement.borderRadius ?? 0}
                    onChange={(e) =>
                      commandManager.execute(updateElementStyleCommand, {
                        slideId: currentSlide.id,
                        elementId: selectedElement.id,
                        patch: { borderRadius: Number(e.target.value) }
                      })
                    }
                    className="bg-white border border-slate-200 rounded px-2 py-1 text-xs"
                  >
                    <option value={0}>Square</option>
                    <option value={8}>Rounded (8px)</option>
                    <option value={24}>Large Curve</option>
                  </select>
                </>
              )}

              {/* Table controls */}
              {selectedElement.type === 'table' && (
                <>
                  <button
                    onClick={() => {
                      const newRows = selectedElement.rows + 1;
                      const newData = [...selectedElement.data, Array(selectedElement.cols).fill('')];
                      commandManager.execute(updateElementStyleCommand, {
                        slideId: currentSlide.id,
                        elementId: selectedElement.id,
                        patch: { rows: newRows, data: newData, h: selectedElement.h + 40 }
                      });
                    }}
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                  >
                    + Add Row
                  </button>
                  <button
                    onClick={() => {
                      const newCols = selectedElement.cols + 1;
                      const newData = selectedElement.data.map((row) => [...row, '']);
                      commandManager.execute(updateElementStyleCommand, {
                        slideId: currentSlide.id,
                        elementId: selectedElement.id,
                        patch: { cols: newCols, data: newData, w: selectedElement.w + 80 }
                      });
                    }}
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                  >
                    + Add Column
                  </button>
                </>
              )}

              <div className="w-px h-8 bg-slate-200" />

              {/* Stacking & Arrangement */}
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

      {/* Stock Photos Modal */}
      {isStockModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-6 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-800 text-base">Select Stock Photo</h3>
              <button
                onClick={() => setIsStockModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-3 gap-4 my-4 max-h-[420px] overflow-y-auto">
              {STOCK_IMAGES.map((img) => (
                <div
                  key={img.url}
                  onClick={() => handleInsertStockPhoto(img.url, img.title)}
                  className="group relative rounded-lg overflow-hidden border border-slate-200 hover:border-blue-500 hover:shadow-md cursor-pointer transition"
                >
                  <img src={img.url} alt={img.title} className="w-full h-32 object-cover" />
                  <div className="p-2 text-xs font-medium text-slate-700 bg-white truncate">
                    {img.title}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsStockModalOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Presentation Info Modal */}
      {isInfoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95">
            <h3 className="font-bold text-slate-800 text-base mb-3">Presentation Properties</h3>
            <div className="space-y-2 text-xs text-slate-600 mb-6">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-medium text-slate-700">Title:</span>
                <span>{deck.title}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-medium text-slate-700">Total Slides:</span>
                <span>{deck.slideOrder.length}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-medium text-slate-700">Slide Canvas:</span>
                <span>960 × 540 pt (16:9 Widescreen)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-medium text-slate-700">Active Theme:</span>
                <span>{deck.theme.name}</span>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setIsInfoModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export / Import Status Toast */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 max-w-md px-3.5 py-2.5 rounded-lg shadow-xl border text-xs flex items-center gap-2.5 ${
            feedback.kind === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : feedback.kind === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          {feedback.kind === 'error' || feedback.kind === 'warning' ? (
            <AlertCircle size={15} className="shrink-0" />
          ) : (
            <CheckCircle2 size={15} className="shrink-0" />
          )}
          <span className="flex-1 font-medium">{feedback.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setFeedback(null)}
            className="p-0.5 rounded hover:bg-black/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </header>
  );
};
