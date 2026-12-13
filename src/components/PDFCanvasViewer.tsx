import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { pdfRenderer } from '../services/pdfRenderer';
import { isNativeMobileApp, isIOSPlatform } from '../utils/platform';
import { PDFDocumentState, ToolMode, TextAnnotation, SignatureAnnotation, StampAnnotation, StrikeoutAnnotation, FreehandDrawing } from '../types/pdf';
import { AcroFormOverlay } from './AcroFormOverlay';
import { TextAnnotationEditor } from './TextAnnotationEditor';
import { SignatureOverlay } from './SignatureOverlay';
import { DrawingCanvasOverlay } from './DrawingCanvasOverlay';
import { ShapeOverlay } from './ShapeOverlay';
import { ImageStampOverlay } from './ImageStampOverlay';
import { ShapeAnnotation, ImageStampAnnotation } from '../types/pdf';
import { Upload, FileCheck2, ShieldCheck, Sparkles, FilePlus, Combine, Download, ZoomIn, ZoomOut, Maximize2, Minimize2, RotateCcw, XCircle, X, Camera, Minus, Plus, Bold, Underline, Type, Palette, Eye, EyeOff, Trash2, Clipboard, Hand, Image as ImageIcon, ScanText } from 'lucide-react';
import appLogo from '../assets/app_logo.jpg';

interface PDFCanvasViewerProps {
  state: PDFDocumentState;
  currentPage: number;
  onPageVisibleChange: (pageNumber: number) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  toolMode: ToolMode;
  pendingSignatureDataUrl?: string | null;
  onCloseDocument?: () => void;
  onUpdateFieldValue: (fieldName: string, value: string | boolean) => void;
  onAddAnnotation: (ann: Omit<TextAnnotation, 'id'>) => void;
  onUpdateAnnotation: (id: string, updated: Partial<TextAnnotation>) => void;
  onDeleteAnnotation: (id: string) => void;
  onAddSignatureAtCoords?: (sig: Omit<SignatureAnnotation, 'id'>) => void;
  onUpdateSignature: (id: string, updated: Partial<SignatureAnnotation>) => void;
  onDeleteSignature: (id: string) => void;
  onAddDrawing: (drawing: Omit<FreehandDrawing, 'id'>) => void;
  onDeleteDrawing: (id: string) => void;
  onAddStamp: (stamp: Omit<StampAnnotation, 'id'>) => void;
  onUpdateStamp?: (id: string, updates: Partial<StampAnnotation>) => void;
  onDeleteStamp: (id: string) => void;
  onAddStrikeout: (strike: Omit<StrikeoutAnnotation, 'id'>) => void;
  onDeleteStrikeout: (id: string) => void;
  onOpenFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onLoadSample: () => void;
  onOpenCreateModal?: () => void;
  onOpenMergeModal?: () => void;
  onOpenScanModal?: () => void;
  onOpenOcrFile?: (file: File) => void;
  onConvertImagesToPdf?: (files: File[]) => void;
  isLoading?: boolean;
  textColor?: string;
  setTextColor?: (color: string) => void;
  textFontSize?: number;
  setTextFontSize?: (size: number) => void;
  textFontFamily?: string;
  setTextFontFamily?: (family: string) => void;
  textIsRedact?: boolean;
  setTextIsRedact?: (redact: boolean) => void;
  textIsUnderline?: boolean;
  setTextIsUnderline?: (underline: boolean) => void;
  shapeStrokeColor?: string;
  shapeFillColor?: string;
  shapeStrokeWidth?: number;
  onAddShape?: (shape: Omit<ShapeAnnotation, 'id'>) => void;
  onUpdateShape?: (id: string, updated: Partial<ShapeAnnotation>) => void;
  onDeleteShape?: (id: string) => void;
  onAddImageStamp?: (img: Omit<ImageStampAnnotation, 'id'>) => void;
  onUpdateImageStamp?: (id: string, updated: Partial<ImageStampAnnotation>) => void;
  onDeleteImageStamp?: (id: string) => void;
  onFocusFormField?: (fieldName: string) => void;
  onFitToWidth?: () => void;
  onSetToolMode?: (mode: ToolMode) => void;
  onOpenSignatureModal?: (tab?: 'draw' | 'type' | 'upload') => void;
  activeTheme?: any;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

interface PageDims {
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
}

export const PDFCanvasViewer: React.FC<PDFCanvasViewerProps> = ({
  state,
  currentPage,
  onPageVisibleChange,
  zoom,
  onZoomChange,
  onFitToWidth,
  onSetToolMode,
  toolMode,
  pendingSignatureDataUrl,
  onCloseDocument,
  onUpdateFieldValue,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onAddSignatureAtCoords,
  onUpdateSignature,
  onDeleteSignature,
  onAddDrawing,
  onDeleteDrawing,
  onAddStamp,
  onUpdateStamp,
  onDeleteStamp,
  onAddStrikeout,
  onDeleteStrikeout,
  onAddShape,
  onUpdateShape,
  onDeleteShape,
  onAddImageStamp,
  onUpdateImageStamp,
  onDeleteImageStamp,
  onOpenFile,
  onLoadSample,
  onOpenCreateModal,
  onOpenMergeModal,
  onOpenScanModal,
  onOpenOcrFile,
  onConvertImagesToPdf,
  isLoading = false,
  textColor,
  setTextColor,
  textFontSize,
  setTextFontSize,
  textFontFamily,
  setTextFontFamily,
  textIsRedact,
  setTextIsRedact,
  textIsUnderline,
  setTextIsUnderline,
  shapeStrokeColor,
  shapeFillColor,
  shapeStrokeWidth,
  onFocusFormField,
  onOpenSignatureModal,
  activeTheme,
  isFullscreen = false,
  onToggleFullscreen,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pagesWrapperRef = useRef<HTMLDivElement>(null);
  const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const [pageDims, setPageDims] = useState<Record<number, PageDims>>({});
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const ocrFileInputRef = useRef<HTMLInputElement>(null);
  const renderingRef = useRef(false);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);
  const inViewRef = useRef<Set<number>>(new Set());
  const [visibleTrigger, setVisibleTrigger] = useState<number>(0);

  // Hand / Pan tool state (click & drag to scroll freely when zoomed in, plus Space+Drag & Middle-click drag)
  const [isPanMode, setIsPanMode] = useState<boolean>(false);
  const [isSpaceHeld, setIsSpaceHeld] = useState<boolean>(false);
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const panStartRef = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(null);
  const panActive = isPanMode || isSpaceHeld;

  // Automatically exit Pan mode if user activates an editing tool (text, draw, sign, etc.)
  useEffect(() => {
    if (toolMode !== 'select') {
      setIsPanMode(false);
    }
  }, [toolMode]);

  // Spacebar temporary Hand/Pan shortcut (like Adobe Acrobat / Figma)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || (document.activeElement as HTMLElement)?.isContentEditable) return;
        e.preventDefault();
        if (!e.repeat) {
          setIsSpaceHeld(true);
        }
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpaceHeld(false);
        setIsPanning(false);
        panStartRef.current = null;
      }
    };
    const handleBlur = () => {
      setIsSpaceHeld(false);
      setIsPanning(false);
      panStartRef.current = null;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Active drag-to-pan movement across the scroll container
  useEffect(() => {
    if (!isPanning) return;
    const handleMouseMove = (e: MouseEvent) => {
      if (!panStartRef.current || !containerRef.current) return;
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      containerRef.current.scrollLeft = panStartRef.current.scrollLeft - dx;
      containerRef.current.scrollTop = panStartRef.current.scrollTop - dy;
    };
    const handleMouseUp = () => {
      setIsPanning(false);
      panStartRef.current = null;
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isPanning]);

  const handleCanvasPanMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    const isMiddleClick = e.button === 1;
    if (!panActive && !isMiddleClick) return;
    if (e.button !== 0 && !isMiddleClick) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, input, textarea, select, a, [data-popover="true"]')) return;
    if (!containerRef.current) return;

    e.preventDefault();
    e.stopPropagation();
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: containerRef.current.scrollLeft,
      scrollTop: containerRef.current.scrollTop,
    };
    setIsPanning(true);
  };

  // Mouse tracking when in signature placement mode
  useEffect(() => {
    if (toolMode === 'sign' && pendingSignatureDataUrl) {
      const handleMouseMove = (e: MouseEvent) => {
        setMousePos({ x: e.clientX, y: e.clientY });
      };
      window.addEventListener('mousemove', handleMouseMove);
      return () => window.removeEventListener('mousemove', handleMouseMove);
    } else {
      setMousePos(null);
    }
  }, [toolMode, pendingSignatureDataUrl]);

  const lastMousePagePosRef = useRef<{ pageIndex: number; x: number; y: number } | null>(null);
  const [isQuickPasteModalOpen, setIsQuickPasteModalOpen] = useState(false);
  const [quickPasteInput, setQuickPasteInput] = useState('');

  const insertPastedText = (rawText: string, specificPage?: number, clickCoords?: { x: number; y: number }) => {
    if (!state.fileBytes || state.numPages === 0 || !rawText || !rawText.trim()) return;

    let targetPageIndex = specificPage !== undefined ? specificPage : Math.max(0, Math.min(state.numPages - 1, currentPage - 1));
    let pasteX = 54;
    let pasteY = 72;

    if (clickCoords) {
      pasteX = clickCoords.x;
      pasteY = clickCoords.y;
    } else if (lastMousePagePosRef.current && lastMousePagePosRef.current.pageIndex >= 0 && lastMousePagePosRef.current.pageIndex < state.numPages) {
      targetPageIndex = lastMousePagePosRef.current.pageIndex;
      pasteX = lastMousePagePosRef.current.x;
      pasteY = lastMousePagePosRef.current.y;
    }

    const pageDim = pageDims[targetPageIndex];
    const pageW = pageDim?.originalWidth || 612;
    const pageH = pageDim?.originalHeight || 792;

    pasteX = Math.max(36, Math.min(pageW - 140, pasteX));
    pasteY = Math.max(36, Math.min(pageH - 60, pasteY));

    const availableWidth = Math.max(220, Math.min(pageW - pasteX - 36, 520));
    const fontSize = textFontSize || 11;

    const newId = `text_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    onAddAnnotation({
      pageIndex: targetPageIndex,
      x: pasteX,
      y: pasteY,
      width: availableWidth,
      text: rawText.trim(),
      fontSize,
      fontFamily: textFontFamily || 'Inter',
      color: textColor || '#000000',
      fontWeight: 'normal',
      isRedact: false,
      isUnderline: false,
    });

    setSelectedTextAnnId(newId);
    if (onSetToolMode) onSetToolMode('text');
  };

  // Global Keyboard Paste (Ctrl+V / Cmd+V) Listener across Document
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'INPUT' || (activeEl as HTMLElement).isContentEditable)
      ) {
        return;
      }

      if (!state.fileBytes || state.numPages === 0) return;

      const pastedText = e.clipboardData?.getData('text/plain') || e.clipboardData?.getData('text');
      if (!pastedText || !pastedText.trim()) return;

      e.preventDefault();
      insertPastedText(pastedText);
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [state.fileBytes, state.numPages, currentPage, pageDims, textFontSize, textFontFamily, textColor, onAddAnnotation, onSetToolMode]);

  // Listen for custom paste events from toolbar buttons
  useEffect(() => {
    const handleCustomPaste = (e: any) => {
      if (e.detail?.text) {
        insertPastedText(e.detail.text);
      }
    };
    const handleCustomOpenModal = () => {
      setIsQuickPasteModalOpen(true);
    };
    window.addEventListener('isa-paste-text', handleCustomPaste);
    window.addEventListener('isa-open-quick-paste', handleCustomOpenModal);
    return () => {
      window.removeEventListener('isa-paste-text', handleCustomPaste);
      window.removeEventListener('isa-open-quick-paste', handleCustomOpenModal);
    };
  }, [state.fileBytes, state.numPages, currentPage, pageDims, textFontSize, textFontFamily, textColor, onAddAnnotation, onSetToolMode]);

  const pageOrder = state?.pageOrder || [];
  const deletedPages = state?.deletedPages || new Set<number>();
  const activePages = pageOrder.filter((idx) => !deletedPages.has(idx));

  const isDrawingToolActive =
    toolMode === 'draw' ||
    toolMode === 'highlight' ||
    toolMode === 'eraser' ||
    toolMode === 'line' ||
    toolMode === 'rectangle' ||
    toolMode === 'oval';

  // Lifted Drawing, Highlighter & Eraser Tool Options States
  const [drawColor, setDrawColor] = useState<string>('#ef4444');
  const [drawThickness, setDrawThickness] = useState<number>(3);
  const [highlightColor, setHighlightColor] = useState<string>('#facc15');
  const [highlightMode, setHighlightMode] = useState<'line' | 'box' | 'freehand'>('line');
  const [highlightThickness, setHighlightThickness] = useState<number>(18);
  const [eraserThickness, setEraserThickness] = useState<number>(12);
  const [eraserColor, setEraserColor] = useState<string>('#ffffff');

  // Text Tool Formatting States
  const [selectedTextAnnId, setSelectedTextAnnId] = useState<string | null>(null);
  const activeTextAnn = selectedTextAnnId ? state.textAnnotations.find((a) => a.id === selectedTextAnnId) : null;
  const currentTextFontSize = activeTextAnn ? activeTextAnn.fontSize : (textFontSize || 14);
  const currentTextTextColor = activeTextAnn ? (activeTextAnn.color || '#000000') : (textColor || '#000000');
  const currentTextIsBold = activeTextAnn ? (activeTextAnn.fontWeight === 'bold' || activeTextAnn.fontWeight === '700' || activeTextAnn.fontWeight === 700 || activeTextAnn.fontWeight === '600') : false;
  const currentTextIsUnderline = activeTextAnn ? !!activeTextAnn.isUnderline : !!textIsUnderline;
  const currentTextIsRedact = activeTextAnn ? !!activeTextAnn.isRedact : !!textIsRedact;

  const [textSizeInput, setTextSizeInput] = useState<string>(String(currentTextFontSize));
  useEffect(() => {
    setTextSizeInput(String(currentTextFontSize));
  }, [currentTextFontSize]);

  const handleApplyTextFontSize = (val: number) => {
    const clamped = Math.max(4, Math.min(150, val));
    if (selectedTextAnnId) {
      onUpdateAnnotation(selectedTextAnnId, { fontSize: clamped });
    }
    if (setTextFontSize) {
      setTextFontSize(clamped);
    }
  };

  const currentTextFontFamily = activeTextAnn ? activeTextAnn.fontFamily : textFontFamily;
  const handleApplyTextFontFamily = (family: string) => {
    if (selectedTextAnnId) {
      onUpdateAnnotation(selectedTextAnnId, { fontFamily: family });
    }
    if (setTextFontFamily) {
      setTextFontFamily(family);
    }
  };

  const handleApplyTextTextColor = (color: string) => {
    if (selectedTextAnnId) {
      onUpdateAnnotation(selectedTextAnnId, { color });
    }
    if (setTextColor) {
      setTextColor(color);
    }
  };

  const handleToggleTextBold = () => {
    const next = currentTextIsBold ? 'normal' : 'bold';
    if (selectedTextAnnId) {
      onUpdateAnnotation(selectedTextAnnId, { fontWeight: next });
    }
  };

  const handleToggleTextUnderline = () => {
    const next = !currentTextIsUnderline;
    if (selectedTextAnnId) {
      onUpdateAnnotation(selectedTextAnnId, { isUnderline: next });
    }
    if (setTextIsUnderline) {
      setTextIsUnderline(next);
    }
  };

  const handleToggleTextRedact = () => {
    const next = !currentTextIsRedact;
    if (selectedTextAnnId) {
      onUpdateAnnotation(selectedTextAnnId, { isRedact: next });
    }
    if (setTextIsRedact) {
      setTextIsRedact(next);
    }
  };

  // True Fit to Screen: calculates actual viewport bounds subtracting headers/paddings
  const handleFitToScreen = useCallback(() => {
    const container = containerRef.current;
    if (!container || activePages.length === 0) return;

    const currentIdx = activePages[currentPage - 1] ?? activePages[0];
    const pageObj = state.pages[currentIdx];
    const baseW = pageObj?.width || 612;
    const baseH = pageObj?.height || 792;
    const rot = state.pageRotations[currentIdx] || 0;
    const isSwapped = rot % 180 !== 0;
    const origW = isSwapped ? baseH : baseW;
    const origH = isSwapped ? baseW : baseH;

    const padX = window.innerWidth < 640 ? 16 : 48;
    const padY = window.innerWidth < 640 ? 80 : 120;
    const availW = Math.max(100, container.clientWidth - padX);
    const availH = Math.max(100, container.clientHeight - padY);

    const fitScale = Math.min(availW / origW, availH / origH);
    const targetZoom = Math.max(0.15, Math.min(5.0, Math.floor(fitScale * 100) / 100));
    onZoomChange(targetZoom);
  }, [state.pages, state.pageRotations, activePages, currentPage, onZoomChange]);

  // Track multi-touch pinch & touch drag state so lifting fingers after a pinch or drag never triggers double-tap zoom reset
  const lastTapRef = useRef<number>(0);
  const lastTapPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastMultiTouchTimeRef = useRef<number>(0);
  const didTouchMoveRef = useRef<boolean>(false);
  const isPinchingRef = useRef<boolean>(false);

  // Double-tap and double-click zoom reset / toggle (strictly single-finger tap, never after pinch/drag)
  const handlePageTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const now = Date.now();
    // Ignore if any finger is still down, or if this touch was part of a 2-finger pinch or drag pan
    if (
      e.touches.length > 0 ||
      e.changedTouches.length !== 1 ||
      isPinchingRef.current ||
      didTouchMoveRef.current ||
      now - lastMultiTouchTimeRef.current < 550
    ) {
      lastTapRef.current = 0;
      return;
    }

    // Ignore taps on interactive overlay items (images, signatures, shapes, text boxes, buttons)
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest(
        '.image-stamp-element, .signature-element, .shape-element, .text-annotation-element, button, input, textarea, select'
      )
    ) {
      lastTapRef.current = 0;
      return;
    }

    const touch = e.changedTouches[0];
    const tapDist = Math.hypot(touch.clientX - lastTapPosRef.current.x, touch.clientY - lastTapPosRef.current.y);

    if (now - lastTapRef.current < 300 && tapDist < 36) {
      if (Math.abs(zoom - 1.0) < 0.05) {
        handleFitToScreen();
      } else {
        onZoomChange(1.0);
      }
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
      lastTapPosRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const handlePageDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest(
        '.image-stamp-element, .signature-element, .shape-element, .text-annotation-element, button, input, textarea, select'
      )
    ) {
      return;
    }

    // Double-clicking on empty page canvas immediately places an editable text box
    const pageDiv = (e.currentTarget as HTMLElement).closest('.pdf-document-page') as HTMLElement | null;
    if (pageDiv) {
      const origIdxStr = pageDiv.getAttribute('data-orig-idx');
      const pageIndex = origIdxStr ? parseInt(origIdxStr, 10) : (currentPage - 1);
      const rect = pageDiv.getBoundingClientRect();
      const dims = pageDims[pageIndex];
      const origW = dims?.originalWidth || 612;
      const origH = dims?.originalHeight || 792;
      const w = rect.width;
      const h = rect.height;
      const clickX = Math.round((e.clientX - rect.left) / (w / origW));
      const clickY = Math.round((e.clientY - rect.top) / (h / origH));

      const newId = `text_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      onAddAnnotation({
        pageIndex,
        x: Math.max(10, Math.min(origW - 80, clickX)),
        y: Math.max(10, Math.min(origH - 30, clickY)),
        text: '',
        fontSize: textFontSize || 11,
        fontFamily: textFontFamily || 'Inter',
        color: textColor || '#000000',
        fontWeight: 'normal',
        width: 140,
        isRedact: false,
        isUnderline: false,
      });
      setSelectedTextAnnId(newId);
      if (onSetToolMode) onSetToolMode('text');
      return;
    }

    if (Math.abs(zoom - 1.0) < 0.05) {
      handleFitToScreen();
    } else {
      onZoomChange(1.0);
    }
  };



  // Ctrl/Cmd + Mouse Wheel Zooming directly on document canvas (clamped to 15% - 500%)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.15 : -0.15;
        const newZoom = Math.max(0.15, Math.min(5.0, zoom + delta));
        onZoomChange(Math.round(newZoom * 100) / 100);
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [zoom, onZoomChange, Boolean(state.fileBytes)]);

  // Keep ref for smooth zoom scaling without stale closure issues
  const zoomRef = useRef(zoom);
  const prevZoomRef = useRef(zoom);
  const pinchFocalRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const [pinchRenderTrigger, setPinchRenderTrigger] = useState(0);

  // 120fps GPU Hardware-Accelerated Pinch-to-Zoom State
  const pinchStateRef = useRef<{
    active: boolean;
    initialZoom: number;
    initialDist: number;
    startMidX: number;
    startMidY: number;
    startScrollLeft: number;
    startScrollTop: number;
    lastScaleRatio: number;
    lastMidX: number;
    lastMidY: number;
  }>({
    active: false,
    initialZoom: 1,
    initialDist: 0,
    startMidX: 0,
    startMidY: 0,
    startScrollLeft: 0,
    startScrollTop: 0,
    lastScaleRatio: 1,
    lastMidX: 0,
    lastMidY: 0,
  });

  const pendingCommitScrollRef = useRef<{ scrollLeft: number; scrollTop: number } | null>(null);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // Synchronously commit scroll position and clear GPU transform right before browser paints the React DOM update
  useLayoutEffect(() => {
    const container = containerRef.current;
    const prevZoom = prevZoomRef.current;
    prevZoomRef.current = zoom;
    if (!container) return;

    if (pendingCommitScrollRef.current) {
      container.scrollLeft = pendingCommitScrollRef.current.scrollLeft;
      container.scrollTop = pendingCommitScrollRef.current.scrollTop;
      pendingCommitScrollRef.current = null;

      if (pagesWrapperRef.current) {
        pagesWrapperRef.current.style.transform = '';
        pagesWrapperRef.current.style.transformOrigin = '';
        pagesWrapperRef.current.style.willChange = '';
      }
      return;
    }

    if (Math.abs(zoom - prevZoom) < 0.001) return;

    if (pinchFocalRef.current.active && prevZoom > 0) {
      const ratio = zoom / prevZoom;
      const focalX = pinchFocalRef.current.x;
      const focalY = pinchFocalRef.current.y;
      container.scrollLeft = Math.max(0, (container.scrollLeft + focalX) * ratio - focalX);
      container.scrollTop = Math.max(0, (container.scrollTop + focalY) * ratio - focalY);
    }
  }, [zoom]);

  // Touch Pinch-to-Zoom & 1-Finger Drag Panning with clamped 15% floor & focal-point stability
  useEffect(() => {
    let isPanning = false;
    let startX = 0;
    let startY = 0;
    let lastPanX = 0;
    let lastPanY = 0;
    let lastPanTime = 0;
    let velX = 0;
    let velY = 0;
    let inertiaRafId: number | null = null;
    let startScrollLeft = 0;
    let startScrollTop = 0;

    const stopInertia = () => {
      if (inertiaRafId !== null) {
        cancelAnimationFrame(inertiaRafId);
        inertiaRafId = null;
      }
      velX = 0;
      velY = 0;
    };

    const getTouchDist = (e: TouchEvent) => {
      if (e.touches.length < 2) return 0;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      return Math.hypot(dx, dy);
    };

    const getTouchMidpoint = (e: TouchEvent, container: HTMLElement) => {
      const rect = container.getBoundingClientRect();
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
      return { midX, midY };
    };

    const isInteractiveOverlayTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(
        target.closest(
          '.image-stamp-element, .signature-element, .shape-element, .text-annotation-element, button, input, textarea, select'
        )
      );
    };

    const isDrawingToolActive =
      toolMode === 'draw' ||
      toolMode === 'highlight' ||
      toolMode === 'eraser' ||
      toolMode === 'line' ||
      toolMode === 'rectangle' ||
      toolMode === 'oval';

    const beginPinch = (e: TouchEvent, container: HTMLElement) => {
      stopInertia();
      const dist = getTouchDist(e);
      if (dist < 5) return;

      const { midX, midY } = getTouchMidpoint(e, container);
      const curZoom = zoomRef.current;
      const curScrollLeft = container.scrollLeft;
      const curScrollTop = container.scrollTop;

      pinchStateRef.current = {
        active: true,
        initialZoom: curZoom,
        initialDist: dist,
        startMidX: midX,
        startMidY: midY,
        startScrollLeft: curScrollLeft,
        startScrollTop: curScrollTop,
        lastScaleRatio: 1,
        lastMidX: midX,
        lastMidY: midY,
      };

      if (pagesWrapperRef.current) {
        pagesWrapperRef.current.style.transformOrigin = '0 0';
        pagesWrapperRef.current.style.willChange = 'transform';
      }

      isPanning = false;
      isPinchingRef.current = true;
      didTouchMoveRef.current = true;
      lastMultiTouchTimeRef.current = Date.now();
      lastTapRef.current = 0;
    };

    const handleTouchStart = (e: TouchEvent) => {
      const container = containerRef.current;
      const target = e.target as HTMLElement | null;
      if (!container || !target || !container.contains(target)) return;

      stopInertia();

      if (e.touches.length >= 2) {
        // If user is 2-finger pinching directly on a selected image stamp, let ImageStampOverlay handle image resize
        if (target.closest('.image-stamp-element')) {
          lastMultiTouchTimeRef.current = Date.now();
          isPanning = false;
          return;
        }
        if (e.cancelable) e.preventDefault();
        beginPinch(e, container);
      } else if (e.touches.length === 1) {
        didTouchMoveRef.current = false;
        pinchFocalRef.current.active = false;
        if (!isDrawingToolActive && !isInteractiveOverlayTarget(target)) {
          isPanning = true;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          lastPanX = startX;
          lastPanY = startY;
          lastPanTime = performance.now();
          startScrollLeft = container.scrollLeft;
          startScrollTop = container.scrollTop;
        } else {
          isPanning = false;
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      const container = containerRef.current;
      const target = e.target as HTMLElement | null;
      if (!container || !target || !container.contains(target)) return;

      if (e.touches.length >= 2) {
        lastMultiTouchTimeRef.current = Date.now();
        didTouchMoveRef.current = true;
        if (target.closest('.image-stamp-element')) {
          isPanning = false;
          return;
        }
        if (e.cancelable) e.preventDefault();

        // If pinch not yet initialized or baseline dist too small, initialize now
        if (!pinchStateRef.current.active || pinchStateRef.current.initialDist < 10) {
          beginPinch(e, container);
          return;
        }

        const currentDist = getTouchDist(e);
        if (currentDist > 8 && pinchStateRef.current.initialDist > 8) {
          const rawRatio = currentDist / pinchStateRef.current.initialDist;
          const s0 = pinchStateRef.current.initialZoom;
          const minRatio = 0.15 / s0;
          const maxRatio = 5.0 / s0;
          const scaleRatio = Math.max(minRatio, Math.min(maxRatio, rawRatio));

          const { midX, midY } = getTouchMidpoint(e, container);

          pinchStateRef.current.lastScaleRatio = scaleRatio;
          pinchStateRef.current.lastMidX = midX;
          pinchStateRef.current.lastMidY = midY;

          // Pure 120 FPS GPU hardware transform - ZERO React re-renders or DOM reflows during gesture
          const tx = midX + pinchStateRef.current.startScrollLeft - (pinchStateRef.current.startScrollLeft + pinchStateRef.current.startMidX) * scaleRatio;
          const ty = midY + pinchStateRef.current.startScrollTop - (pinchStateRef.current.startScrollTop + pinchStateRef.current.startMidY) * scaleRatio;

          if (pagesWrapperRef.current) {
            pagesWrapperRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scaleRatio.toFixed(4)})`;
          }
        }
        return;
      } else if (isPanning && e.touches.length === 1 && !isDrawingToolActive) {
        if (Date.now() - lastMultiTouchTimeRef.current < 350) return;
        const curX = e.touches[0].clientX;
        const curY = e.touches[0].clientY;
        const dx = curX - startX;
        const dy = curY - startY;

        if (Math.hypot(dx, dy) > 6) {
          didTouchMoveRef.current = true;
          if (e.cancelable) e.preventDefault();
        }

        const now = performance.now();
        const dt = Math.max(1, now - lastPanTime);
        velX = (lastPanX - curX) / dt;
        velY = (lastPanY - curY) / dt;
        lastPanX = curX;
        lastPanY = curY;
        lastPanTime = now;

        container.scrollLeft = startScrollLeft - dx;
        container.scrollTop = startScrollTop - dy;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const container = containerRef.current;
      const wasPinching = pinchStateRef.current.active;

      if (wasPinching || e.touches.length >= 1) {
        lastMultiTouchTimeRef.current = Date.now();
      }

      if (e.touches.length < 2) {
        if (wasPinching) {
          pinchStateRef.current.active = false;
          isPinchingRef.current = false;
          isPanning = false;

          const {
            initialZoom,
            startMidX,
            startMidY,
            startScrollLeft,
            startScrollTop,
            lastScaleRatio,
            lastMidX,
            lastMidY,
          } = pinchStateRef.current;

          const finalZoom = Math.max(0.15, Math.min(5.0, Math.round(initialZoom * lastScaleRatio * 100) / 100));
          const zoomRatio = finalZoom / initialZoom;

          // Compute exact scroll position matching the last transform frame down to the pixel
          const finalScrollLeft = Math.max(0, Math.round((startScrollLeft + startMidX) * zoomRatio - lastMidX));
          const finalScrollTop = Math.max(0, Math.round((startScrollTop + startMidY) * zoomRatio - lastMidY));

          if (Math.abs(finalZoom - initialZoom) < 0.005) {
            // Zoom did not change: clear GPU transform immediately and set final scroll
            if (pagesWrapperRef.current) {
              pagesWrapperRef.current.style.transform = '';
              pagesWrapperRef.current.style.transformOrigin = '';
              pagesWrapperRef.current.style.willChange = '';
            }
            if (container) {
              container.scrollLeft = finalScrollLeft;
              container.scrollTop = finalScrollTop;
            }
            pendingCommitScrollRef.current = null;
          } else {
            // Commit scroll in pendingCommitScrollRef for useLayoutEffect right before next paint
            pendingCommitScrollRef.current = {
              scrollLeft: finalScrollLeft,
              scrollTop: finalScrollTop,
            };
            onZoomChange(finalZoom);
            setPinchRenderTrigger((prev) => prev + 1);
          }
        }
      }

      if (e.touches.length === 0) {
        if (isPanning && didTouchMoveRef.current && container && !wasPinching && Date.now() - lastMultiTouchTimeRef.current > 350) {
          const timeSinceLastMove = performance.now() - lastPanTime;
          if (timeSinceLastMove < 80 && Math.hypot(velX, velY) > 0.15) {
            let stepVx = velX * 16;
            let stepVy = velY * 16;
            const runInertia = () => {
              if (!containerRef.current) return;
              containerRef.current.scrollLeft += stepVx;
              containerRef.current.scrollTop += stepVy;
              stepVx *= 0.92;
              stepVy *= 0.92;
              if (Math.hypot(stepVx, stepVy) > 0.5) {
                inertiaRafId = requestAnimationFrame(runInertia);
              } else {
                inertiaRafId = null;
              }
            };
            inertiaRafId = requestAnimationFrame(runInertia);
          }
        }
        isPanning = false;
        pinchFocalRef.current.active = false;
      }
    };

    const preventSafariGesture = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('gesturestart', preventSafariGesture, { passive: false });
    window.addEventListener('gesturechange', preventSafariGesture, { passive: false });
    window.addEventListener('gestureend', preventSafariGesture, { passive: false });

    window.addEventListener('touchstart', handleTouchStart, { passive: false });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      stopInertia();
      if (pagesWrapperRef.current) {
        pagesWrapperRef.current.style.transform = '';
        pagesWrapperRef.current.style.transformOrigin = '';
        pagesWrapperRef.current.style.willChange = '';
      }
      window.removeEventListener('gesturestart', preventSafariGesture);
      window.removeEventListener('gesturechange', preventSafariGesture);
      window.removeEventListener('gestureend', preventSafariGesture);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [toolMode, onZoomChange, Boolean(state.fileBytes)]);

  // Track pages currently visible in viewport via IntersectionObserver without React state thrashing
  useEffect(() => {
    const container = containerRef.current;
    if (!container || activePages.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let hasNewlyVisible = false;
        for (const entry of entries) {
          const pageIndexStr = entry.target.getAttribute('data-orig-idx');
          if (pageIndexStr !== null) {
            const idx = parseInt(pageIndexStr, 10);
            if (entry.isIntersecting) {
              if (!inViewRef.current.has(idx)) {
                inViewRef.current.add(idx);
                hasNewlyVisible = true;
              }
            } else {
              inViewRef.current.delete(idx);
            }
          }
        }
        if (hasNewlyVisible) {
          setVisibleTrigger((prev) => prev + 1);
        }
      },
      {
        root: container,
        rootMargin: '400px 0px 400px 0px',
        threshold: 0.01,
      }
    );

    const pageElements = container.querySelectorAll('.pdf-document-page');
    pageElements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [activePages, Boolean(state.fileBytes)]);

  // LAZY PAGE RENDERING:
  // Renders the currently visible page and adjacent pages, prioritizing current page (< 200ms)
  useEffect(() => {
    if (!state.fileBytes || activePages.length === 0) {
      setPageDims({});
      return;
    }

    // While user is actively pinching with 2 fingers, let CSS scale the existing canvas at 60fps
    // and wait until fingers pause or lift to run the heavy high-DPI PDF.js render
    const isActivelyPinching = isPinchingRef.current;

    let cancelled = false;
    renderingRef.current = true;

    if (!isActivelyPinching) {
      pdfRenderer.cancelAllRenders();
    }

    const renderVisiblePages = async () => {
      // 1. Determine active window of pages to render: current page + immediate adjacent pages
      const currentSeq = Math.max(0, Math.min(activePages.length - 1, currentPage - 1));
      const targetSeqIndices: number[] = [currentSeq];
      if (currentSeq + 1 < activePages.length) targetSeqIndices.push(currentSeq + 1);
      if (currentSeq - 1 >= 0) targetSeqIndices.push(currentSeq - 1);

      const targetOrigIndices = new Set<number>(targetSeqIndices.map((s) => activePages[s]));
      // Include any page elements detected in-view by IntersectionObserver
      inViewRef.current.forEach((idx) => targetOrigIndices.add(idx));

      // Cancel tasks for canvases that are NOT in target pages
      for (const [origIdx, canvas] of canvasRefs.current.entries()) {
        if (!targetOrigIndices.has(origIdx)) {
          pdfRenderer.cancelRender(canvas);
        }
      }

      // Prioritize current page first for instant visual feedback (< 200ms)
      const currentIdx = activePages[currentSeq];
      const orderedPages = currentIdx !== undefined
        ? [currentIdx, ...Array.from(targetOrigIndices).filter((idx) => idx !== currentIdx)]
        : Array.from(targetOrigIndices);

      for (const origIdx of orderedPages) {
        if (cancelled) break;
        const canvas = canvasRefs.current.get(origIdx);
        if (!canvas) continue;
        try {
          const rot = state.pageRotations[origIdx] || 0;
          const dims = await pdfRenderer.renderPageToCanvas(origIdx, canvas, zoom, rot, state.fileBytes);
          if (!cancelled) {
            setPageDims((prev) => {
              const cur = prev[origIdx];
              if (
                cur &&
                cur.width === dims.width &&
                cur.height === dims.height &&
                cur.originalWidth === dims.originalWidth &&
                cur.originalHeight === dims.originalHeight
              ) {
                return prev;
              }
              return { ...prev, [origIdx]: dims };
            });
          }
        } catch (err: any) {
          if (err?.name !== 'RenderingCancelledException') {
            console.error(`Error rendering page ${origIdx}:`, err);
          }
        }
      }
    };

    const debounceMs = isActivelyPinching ? 160 : 20;
    const debounceTimer = setTimeout(() => {
      renderVisiblePages().finally(() => { renderingRef.current = false; });
    }, debounceMs);

    return () => {
      clearTimeout(debounceTimer);
      cancelled = true;
      if (!isPinchingRef.current) {
        pdfRenderer.cancelAllRenders();
      }
    };
  }, [state.fileBytes, state.pageOrder, state.deletedPages, state.pageRotations, zoom, currentPage, visibleTrigger, pinchRenderTrigger]);

  const lastScrollTriggeredPageRef = useRef<number | null>(null);
  const currentPageRef = useRef<number>(currentPage);
  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  // Synchronize Sidebar & Toolbar active page selection when scrolling through document pages
  useEffect(() => {
    const container = containerRef.current;
    if (!container || activePages.length <= 1) return;

    let rafId: number | null = null;
    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (!containerRef.current) return;
        const cRect = containerRef.current.getBoundingClientRect();
        const viewportCenterY = cRect.top + cRect.height * 0.42;

        const pageNodes = containerRef.current.querySelectorAll('.pdf-document-page');
        let bestPageNum = currentPageRef.current;
        let minDistance = Infinity;

        pageNodes.forEach((node, seqIdx) => {
          const rect = node.getBoundingClientRect();
          const pageNum = seqIdx + 1;
          // If the viewport reference line falls directly inside this page, select it immediately
          if (rect.top <= viewportCenterY && rect.bottom >= viewportCenterY) {
            bestPageNum = pageNum;
            minDistance = -1;
          } else if (minDistance >= 0) {
            const pageCenterY = (rect.top + rect.bottom) / 2;
            const dist = Math.abs(pageCenterY - viewportCenterY);
            if (dist < minDistance) {
              minDistance = dist;
              bestPageNum = pageNum;
            }
          }
        });

        if (bestPageNum !== currentPageRef.current) {
          lastScrollTriggeredPageRef.current = bestPageNum;
          currentPageRef.current = bestPageNum;
          onPageVisibleChange(bestPageNum);
        }
      });
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      container.removeEventListener('scroll', handleScroll);
    };
  }, [activePages, onPageVisibleChange, Boolean(state.fileBytes)]);

  // Scroll to page when currentPage changes via Sidebar thumbnail click or Header toolbar
  useEffect(() => {
    if (activePages.length === 0) return;
    if (lastScrollTriggeredPageRef.current === currentPage) {
      lastScrollTriggeredPageRef.current = null;
      return;
    }
    const targetIdx = activePages[currentPage - 1];
    if (targetIdx !== undefined) {
      const el = canvasRefs.current.get(targetIdx);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentPage]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file?.type === 'application/pdf') {
      const fakeEvt = { target: { files: [file] } } as unknown as React.ChangeEvent<HTMLInputElement>;
      onOpenFile(fakeEvt);
    }
  };

  const isLight = activeTheme?.id === 'light_pearl' || activeTheme?.id === 'gold_sunlight';

  // Show landing page when no document loaded (and not loading)
  if (!state.fileBytes && !isLoading) {
    return (
      <main
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`flex-1 overflow-y-auto flex flex-col items-center justify-start sm:justify-center p-4 sm:p-6 min-h-0 ${activeTheme?.bgClass || 'bg-slate-950'} ${isLight ? 'text-slate-900' : 'text-slate-100'} relative transition-colors duration-500`}
      >
        {/* Background glows */}
        <div className="absolute w-[600px] h-[600px] bg-cyan-500/5 rounded-full blur-3xl pointer-events-none -top-40 -left-40" />
        <div className="absolute w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-3xl pointer-events-none -bottom-40 -right-40" />

        <div className={`relative ${onConvertImagesToPdf ? 'max-w-2xl' : 'max-w-xl'} w-full p-10 rounded-3xl border-2 border-dashed flex flex-col items-center text-center backdrop-blur-xl transition-all ${
          isDragOver
            ? 'border-cyan-400 bg-cyan-950/50 scale-105 shadow-2xl shadow-cyan-500/30 ring-2 ring-cyan-400/50'
            : isLight
            ? 'border-slate-300 bg-white/95 text-slate-900 shadow-2xl'
            : 'border-slate-700/80 bg-slate-900/70 hover:border-cyan-500/60 shadow-xl'
        }`}>
          <div className="w-20 h-20 rounded-2xl overflow-hidden mb-6 shadow-2xl shadow-cyan-500/30 ring-2 ring-cyan-500/40">
            <img src={appLogo} alt="PDF Engine Studio Logo" className="w-full h-full object-cover" />
          </div>
          <h2 className={`text-2xl font-extrabold ${isLight ? 'text-slate-900' : 'text-white'} mb-2 tracking-tight`}>ISASecuredPDF Suite</h2>
          <p className={`text-xs sm:text-sm ${isLight ? 'text-slate-700' : 'text-slate-400'} mb-8 max-w-md leading-relaxed`}>
            100% client-side air-gapped PDF engine. <span className="text-cyan-600 font-semibold">Drag & drop PDF anywhere or choose an option below</span>. No data ever leaves your device.
          </p>

          <input type="file" ref={fileInputRef} onChange={onOpenFile} accept="application/pdf" className="hidden" />
          {onConvertImagesToPdf && (
            <input
              type="file"
              ref={imageInputRef}
              onChange={(e) => {
                const picked = e.target.files ? Array.from(e.target.files) : [];
                e.target.value = '';
                if (picked.length > 0) {
                  onConvertImagesToPdf(picked);
                }
              }}
              accept="image/png,image/jpeg,image/webp,image/bmp,image/gif"
              multiple
              className="hidden"
            />
          )}

          <div className={`grid grid-cols-2 ${onConvertImagesToPdf ? 'sm:grid-cols-5' : 'sm:grid-cols-4'} gap-3 w-full`}>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center space-x-1.5 px-3 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-cyan-500/25 transition active:scale-95"
            >
              <Upload className="w-4 h-4" />
              <span>Open PDF</span>
            </button>

            {onOpenScanModal && (
              <button
                onClick={onOpenScanModal}
                className="flex items-center justify-center space-x-1.5 px-3 py-3 bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold text-xs rounded-xl border border-cyan-500/40 transition"
              >
                <Camera className="w-4 h-4 text-cyan-400" />
                <span>Scan Camera</span>
              </button>
            )}

            {onOpenCreateModal && (
              <button
                onClick={onOpenCreateModal}
                className="flex items-center justify-center space-x-1.5 px-3 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl border border-slate-700 transition"
              >
                <FilePlus className="w-4 h-4 text-cyan-400" />
                <span>New Blank</span>
              </button>
            )}

            {onOpenMergeModal && (
              <button
                onClick={onOpenMergeModal}
                className="flex items-center justify-center space-x-1.5 px-3 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl border border-slate-700 transition"
              >
                <Combine className="w-4 h-4 text-cyan-400" />
                <span>Combine</span>
              </button>
            )}

            {onConvertImagesToPdf && (
              <button
                onClick={() => imageInputRef.current?.click()}
                className="flex items-center justify-center space-x-1.5 px-3 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl border border-slate-700 transition"
                title="Convert one or more images (PNG, JPG, WebP) directly to a PDF"
              >
                <ImageIcon className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Image to PDF</span>
              </button>
            )}
          </div>

          {onOpenOcrFile && (
            <>
              <input
                type="file"
                ref={ocrFileInputRef}
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    onOpenOcrFile(f);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                onClick={() => ocrFileInputRef.current?.click()}
                className="mt-3 w-full flex items-center justify-center space-x-2 px-4 py-3 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 font-bold text-xs rounded-xl border border-emerald-500/40 transition active:scale-95 shadow-md shadow-emerald-500/10"
              >
                <ScanText className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Offline OCR — Make Scanned PDF Searchable</span>
                <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 shrink-0">
                  100% Local
                </span>
              </button>
            </>
          )}

          {/* Drag & Drop Any PDF Dropzone Feature Box */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className={`mt-6 p-6 w-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all group ${
              isDragOver
                ? 'border-cyan-400 bg-cyan-950/60 scale-102 shadow-lg shadow-cyan-500/20'
                : 'border-cyan-500/30 bg-slate-950/60 hover:border-cyan-400 hover:bg-slate-900/90'
            }`}
          >
            <div className="p-3 bg-cyan-500/10 text-cyan-400 rounded-xl mb-2.5 group-hover:scale-110 transition border border-cyan-500/20">
              <Upload className="w-6 h-6 text-cyan-400" />
            </div>
            <span className="text-xs font-bold text-slate-200 group-hover:text-cyan-300 transition">
              Drag & Drop Any PDF File Here
            </span>
            <span className="text-[11px] text-slate-400 mt-1">
              or click to browse local files from your device
            </span>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-800/80 flex items-center justify-center space-x-2 text-xs text-emerald-400 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>100% On-Device & Air-Gapped Processing — Zero Server Upload</span>
          </div>
        </div>
      </main>
    );
  }

  // Show skeleton while loading
  if (isLoading && !state.fileBytes) {
    return (
      <main className={`flex-1 flex items-center justify-center ${activeTheme?.bgClass || 'bg-slate-950'}`}>
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-400">Rendering PDF…</p>
        </div>
      </main>
    );
  }

  const isMobileDevice = isNativeMobileApp() || isIOSPlatform() || (typeof window !== 'undefined' && window.innerWidth < 768);

  return (
    <div className="relative flex-1 h-full w-full overflow-hidden flex flex-col select-none">
      {/* Fullscreen Mobile Safe-Area Header: Keeps PDF completely below the Dynamic Island, camera notch, and status bar */}
      {isFullscreen && isMobileDevice ? (
        <div
          className="w-full shrink-0 bg-slate-950/95 border-b border-white/5 backdrop-blur-md flex items-center justify-center relative z-40 select-none animate-fadeIn"
          style={{
            paddingTop: 'max(env(safe-area-inset-top, 44px), 44px)',
            paddingBottom: '8px',
          }}
        >
          {onToggleFullscreen && (
            <button
              onClick={onToggleFullscreen}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-slate-900/90 hover:bg-slate-800 text-white/80 hover:text-white border border-white/15 hover:border-cyan-500/50 rounded-full shadow-lg backdrop-blur-md transition active:scale-95 text-xs font-bold"
              title="Exit Fullscreen"
            >
              <Minimize2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Exit Fullscreen</span>
            </button>
          )}
        </div>
      ) : (
        /* Floating Exit Fullscreen pill on desktop web */
        isFullscreen && onToggleFullscreen && (
          <div className="absolute top-3 sm:top-4 left-1/2 transform -translate-x-1/2 z-40 pointer-events-auto">
            <button
              onClick={onToggleFullscreen}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-950/40 hover:bg-slate-900/80 text-white/70 hover:text-white border border-white/15 hover:border-cyan-500/40 rounded-full shadow-2xl backdrop-blur-md transition active:scale-95 text-xs font-bold group"
              title="Exit Fullscreen (Esc)"
            >
              <Minimize2 className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition" />
              <span className="text-white/70 group-hover:text-white transition">Exit Fullscreen</span>
            </button>
          </div>
        )
      )}

      {/* Floating Close Button: Anchored to page viewer, in line with viewer on desktop web */}
      {onCloseDocument && !isNativeMobileApp() && (
        <div className="absolute top-3 sm:top-4 right-3 sm:right-6 z-40 pointer-events-auto">
          <button
            onClick={onCloseDocument}
            className="p-2 sm:p-2.5 bg-slate-950/20 hover:bg-rose-950/40 text-rose-400/50 hover:text-rose-300 border border-white/10 hover:border-rose-500/30 rounded-xl shadow-2xl backdrop-blur-md transition active:scale-95 group"
            title="Close document"
          >
            <X className="w-4 h-4 text-rose-400/50 group-hover:text-rose-300 group-hover:scale-110 transition duration-200" />
          </button>
        </div>
      )}

      {/* Floating Canvas Zoom Controls: 70% transparent backdrop */}
      <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 z-30 pointer-events-auto flex items-center space-x-1.5 px-3 py-2 bg-slate-950/70 backdrop-blur-md border border-white/10 rounded-full shadow-2xl text-white/50">
        <button
          onClick={() => onZoomChange(Math.max(0.15, Math.round((zoom - 0.15) * 100) / 100))}
          className="p-1.5 text-white/50 hover:text-white rounded-full hover:bg-white/10 transition"
          title="Zoom Out (Ctrl + Scroll Down)"
        >
          <ZoomOut className="w-4 h-4 text-white/50 hover:text-white transition" />
        </button>

        <span className="text-xs font-mono font-bold w-12 text-center text-white/50 hover:text-white transition">
          {Math.round(zoom * 100)}%
        </span>

        <button
          onClick={() => onZoomChange(Math.min(5.0, Math.round((zoom + 0.15) * 100) / 100))}
          className="p-1.5 text-white/50 hover:text-white rounded-full hover:bg-white/10 transition"
          title="Zoom In (Ctrl + Scroll Up)"
        >
          <ZoomIn className="w-4 h-4 text-white/50 hover:text-white transition" />
        </button>

        <div className="h-4 w-px bg-white/10 my-auto mx-1" />

        <button
          onClick={() => onZoomChange(1.0)}
          className="px-2.5 py-1 text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-white/50 hover:text-white border border-white/10 rounded-full transition"
          title="Reset Zoom to 100%"
        >
          100%
        </button>

        <button
          onClick={handleFitToScreen}
          className="px-2.5 py-1 text-[11px] font-bold bg-white/5 hover:bg-cyan-500/20 text-white/50 hover:text-cyan-300 border border-white/10 hover:border-cyan-500/30 rounded-full transition shadow-sm"
          title="Auto Fit Page to Screen"
        >
          Fit Screen
        </button>

        <div className="h-4 w-px bg-white/10 my-auto mx-1" />

        <button
          type="button"
          onClick={() => {
            const next = !isPanMode;
            setIsPanMode(next);
            if (next && toolMode !== 'select' && onSetToolMode) {
              onSetToolMode('select');
            }
          }}
          className={`flex items-center space-x-1 px-2.5 py-1 text-[11px] font-bold rounded-full border transition shadow-sm ${
            panActive
              ? 'bg-cyan-500/25 text-cyan-200 border-cyan-400/60 shadow-cyan-500/20'
              : 'bg-white/5 hover:bg-white/15 text-white/60 hover:text-white border-white/10'
          }`}
          title="Hand / Pan Tool — Click & drag anywhere to scroll around zoomed PDF (Tip: also hold Spacebar + drag)"
        >
          <Hand className="w-3.5 h-3.5" />
          <span>Pan</span>
        </button>

        {onToggleFullscreen && (
          <>
            <div className="h-4 w-px bg-white/10 my-auto mx-1" />
            <button
              onClick={onToggleFullscreen}
              className={`p-1.5 rounded-full transition ${
                isFullscreen
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shadow'
                  : 'text-white/50 hover:text-white hover:bg-white/10'
              }`}
              title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen Reading Mode'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4 text-white/50 hover:text-white" />}
            </button>
          </>
        )}
      </div>

      {/* Secondary Tool Options Bar - Docked at Top in Normal Flow on Mobile App, Floating on Web */}
      {(toolMode === 'draw' || toolMode === 'highlight' || toolMode === 'eraser' || (isNativeMobileApp() && toolMode === 'text')) && (
        <div
          className={
            isNativeMobileApp()
              ? "relative w-full bg-slate-900/98 border-b border-cyan-500/20 z-30 shrink-0 px-2.5 py-1.5 flex items-center justify-start sm:justify-center gap-1.5 sm:gap-2 shadow-lg text-xs select-none overflow-x-auto scrollbar-none animate-fadeIn"
              : "absolute top-2 sm:top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-auto max-w-[calc(100vw-16px)] sm:max-w-2xl bg-slate-900/95 border border-slate-700/80 backdrop-blur-md rounded-2xl px-2.5 py-1.5 flex items-center gap-1.5 sm:gap-2 shadow-2xl text-xs select-none animate-fadeIn overflow-x-auto scrollbar-none"
          }
          onClick={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          {toolMode === 'eraser' && (
            <>
              <div className="flex items-center gap-1 text-[10px] font-bold text-amber-400 shrink-0">
                <span>🧹</span>
                <span>Eraser</span>
              </div>

              {/* Adopted PDF Background Color */}
              <div className="flex items-center gap-1 pl-1 border-l border-slate-700 shrink-0" title={`Erasing with PDF color: ${eraserColor}`}>
                <span className="text-[9px] text-slate-400">Color:</span>
                <span
                  className="w-4 h-4 rounded-full border border-white/70 shadow-sm shrink-0"
                  style={{ backgroundColor: eraserColor }}
                />
                <button
                  type="button"
                  onClick={() => setEraserColor('#ffffff')}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition ${
                    eraserColor.toLowerCase() === '#ffffff'
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                  title="Force White Erase"
                >
                  White
                </button>
              </div>

              <div className="w-px h-3.5 bg-slate-700 mx-0.5 shrink-0" />

              {/* Eraser Stroke Thickness Presets */}
              <div className="flex items-center gap-1 shrink-0">
                {[
                  { label: '4px', size: 4 },
                  { label: '8px', size: 8 },
                  { label: '16px', size: 16 },
                  { label: '32px', size: 32 },
                ].map((s) => (
                  <button
                    key={s.size}
                    type="button"
                    onClick={() => setEraserThickness(s.size)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition flex items-center gap-1 ${
                      eraserThickness === s.size
                        ? 'bg-amber-500 text-slate-950 shadow'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {toolMode === 'draw' && (
            <>
              <div className="flex items-center gap-1 text-[10px] font-bold text-cyan-400 shrink-0">
                <span>✏️</span>
                <span>Pen</span>
              </div>

              <div className="w-px h-3.5 bg-slate-700 mx-0.5 shrink-0" />

              {/* Pencil Palette Colors */}
              <div className="flex items-center gap-1 shrink-0">
                {['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#000000'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDrawColor(c)}
                    className={`w-4 h-4 rounded-full border transition shrink-0 ${
                      drawColor === c
                        ? 'scale-125 border-white ring-2 ring-cyan-400 shadow'
                        : 'border-white/30 opacity-80 hover:opacity-100 hover:scale-110'
                    }`}
                    style={{ backgroundColor: c }}
                    title={`Color ${c}`}
                  />
                ))}
              </div>

              <div className="w-px h-3.5 bg-slate-700 mx-0.5 shrink-0" />

              {/* Stroke Thickness Presets */}
              <div className="flex items-center gap-1 shrink-0">
                {[
                  { label: '2px', size: 2 },
                  { label: '5px', size: 5 },
                  { label: '10px', size: 10 },
                  { label: '16px', size: 16 },
                ].map((s) => (
                  <button
                    key={s.size}
                    type="button"
                    onClick={() => setDrawThickness(s.size)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition flex items-center gap-1 ${
                      drawThickness === s.size
                        ? 'bg-cyan-500 text-white shadow'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span
                      className="rounded-full inline-block"
                      style={{
                        width: `${Math.min(6, Math.max(2, s.size / 2))}px`,
                        height: `${Math.min(6, Math.max(2, s.size / 2))}px`,
                        backgroundColor: drawColor,
                      }}
                    />
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {toolMode === 'highlight' && (
            <>
              {/* Highlighter Mode Buttons */}
              <div className="flex items-center gap-1 shrink-0">
                {[
                  { mode: 'line' as const, label: 'Line', icon: '📏' },
                  { mode: 'box' as const, label: 'Box', icon: '📦' },
                  { mode: 'freehand' as const, label: 'Pen', icon: '✏️' },
                ].map((m) => (
                  <button
                    key={m.mode}
                    type="button"
                    onClick={() => setHighlightMode(m.mode)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition ${
                      highlightMode === m.mode
                        ? 'bg-yellow-500 text-slate-950 shadow'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>{m.icon}</span>
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              <div className="w-px h-3.5 bg-slate-700 mx-0.5 shrink-0" />

              {/* Highlighter Colors */}
              <div className="flex items-center gap-1 shrink-0">
                {['#facc15', '#4ade80', '#38bdf8', '#f472b6', '#fb923c', '#c084fc'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setHighlightColor(c)}
                    className={`w-4 h-4 rounded-full border transition shrink-0 ${
                      highlightColor === c
                        ? 'scale-125 border-white ring-2 ring-yellow-400 shadow'
                        : 'border-white/30 opacity-80 hover:opacity-100 hover:scale-110'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>

              {/* Highlighter Thickness (freehand mode) */}
              {highlightMode === 'freehand' && (
                <>
                  <div className="w-px h-3.5 bg-slate-700 mx-0.5 shrink-0" />
                  <div className="flex items-center gap-1 shrink-0">
                    {[
                      { label: '10px', size: 10 },
                      { label: '18px', size: 18 },
                      { label: '28px', size: 28 },
                    ].map((s) => (
                      <button
                        key={s.size}
                        type="button"
                        onClick={() => setHighlightThickness(s.size)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition ${
                          highlightThickness === s.size
                            ? 'bg-yellow-500 text-slate-950 shadow'
                            : 'bg-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {isNativeMobileApp() && toolMode === 'text' && (
            <>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setTextIsRedact && setTextIsRedact(true)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition ${
                    textIsRedact
                      ? 'bg-cyan-500 text-slate-950 shadow'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  Edit Text
                </button>
                <button
                  type="button"
                  onClick={() => setTextIsRedact && setTextIsRedact(false)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition ${
                    !textIsRedact
                      ? 'bg-blue-500 text-white shadow'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  Write New
                </button>
              </div>

              <div className="w-px h-3.5 bg-slate-700 mx-0.5 shrink-0" />

              <button
                type="button"
                onClick={async () => {
                  try {
                    if (navigator.clipboard && navigator.clipboard.readText) {
                      const text = await navigator.clipboard.readText();
                      if (text && text.trim()) {
                        insertPastedText(text.trim());
                        return;
                      }
                    }
                  } catch (e) {}
                  setIsQuickPasteModalOpen(true);
                }}
                className="px-2 py-0.5 bg-cyan-500/20 hover:bg-cyan-500 text-cyan-300 hover:text-white rounded-lg transition flex items-center gap-1 text-[10px] font-bold active:scale-95 border border-cyan-500/30 shrink-0"
                title="Paste Text from Clipboard"
              >
                <Clipboard className="w-3 h-3" />
                <span>Paste</span>
              </button>

              <div className="w-px h-3.5 bg-slate-700 mx-0.5 shrink-0" />

              <div className="flex items-center space-x-1 bg-slate-800 rounded-lg px-1.5 py-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setTextFontSize && setTextFontSize(Math.max(4, Math.round(((textFontSize || 11) - 1) * 10) / 10))}
                  className="text-slate-300 hover:text-white font-bold text-xs px-1"
                  title="Smaller font"
                >
                  -
                </button>
                <span className="font-mono text-cyan-300 font-bold text-[11px] select-none">
                  {Math.round(textFontSize || 11)}pt
                </span>
                <button
                  type="button"
                  onClick={() => setTextFontSize && setTextFontSize(Math.min(100, Math.round(((textFontSize || 11) + 1) * 10) / 10))}
                  className="text-slate-300 hover:text-white font-bold text-xs px-1"
                  title="Bigger font"
                >
                  +
                </button>
              </div>
            </>
          )}

          {/* Swift Tool Switch / Done Button (Desktop only, mobile uses tool icons) */}
          <div className="w-px h-3.5 bg-slate-700 mx-0.5 shrink-0 hidden sm:block" />
          <button
            type="button"
            onClick={() => onSetToolMode ? onSetToolMode('select') : null}
            title="Done / Switch back to Select mode"
            className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition shrink-0 hidden sm:flex items-center gap-1 active:scale-95"
          >
            <X className="w-3.5 h-3.5" />
            <span className="text-[10px] hidden sm:inline">Done</span>
          </button>
        </div>
      )}

      <main
        ref={containerRef}
        tabIndex={0}
        onMouseDownCapture={handleCanvasPanMouseDown}
        style={{ touchAction: isDrawingToolActive ? 'none' : 'pan-x pan-y' }}
        className={`flex-1 h-full min-h-0 overflow-y-auto overflow-x-auto max-w-[100vw] ${activeTheme?.bgClass || 'bg-slate-950'} p-2 sm:p-8 pb-24 sm:pb-28 flex flex-col items-start ${isNativeMobileApp() ? 'sm:items-center' : ''} relative focus:outline-none min-w-0 transition-colors duration-500 ${
          isPanning ? 'cursor-grabbing select-none' : panActive ? 'cursor-grab select-none' : ''
        }`}
      >
        <div
          ref={pagesWrapperRef}
          className={
            isNativeMobileApp()
              ? "pdf-pages-wrapper min-w-full flex flex-col items-start sm:items-center space-y-4 sm:space-y-8"
              : "pdf-pages-wrapper w-max min-w-full flex flex-col items-start space-y-4 sm:space-y-8"
          }
        >
          {activePages.map((origIdx, seqIdx) => {
            const pageNum = seqIdx + 1;
            const dims = pageDims[origIdx];
            const rot = state.pageRotations[origIdx] || 0;
            const isSwapped = rot % 180 !== 0;
            const pageObj = state.pages[origIdx];
            const baseW = pageObj?.width || 612;
            const baseH = pageObj?.height || 792;
            const origW = dims?.originalWidth ?? (isSwapped ? baseH : baseW);
            const origH = dims?.originalHeight ?? (isSwapped ? baseW : baseH);
            // Dynamic zoom sizing: prevents container from lagging behind canvas resolution
            const w = Math.round(origW * zoom);
            const h = Math.round(origH * zoom);

            return (
              <div
                key={origIdx}
                data-orig-idx={origIdx}
                onTouchEnd={handlePageTouchEnd}
                onDoubleClick={handlePageDoubleClick}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const screenX = e.clientX - rect.left;
                  const screenY = e.clientY - rect.top;
                  lastMousePagePosRef.current = {
                    pageIndex: origIdx,
                    x: Math.round(screenX / (w / origW)),
                    y: Math.round(screenY / (h / origH)),
                  };
                }}
                className={`pdf-document-page relative bg-white shadow-2xl my-4 ${isNativeMobileApp() ? '' : 'mx-auto'} select-none overflow-hidden flex-shrink-0 ${
                  isPanning ? 'cursor-grabbing' : panActive ? 'cursor-grab' : 'cursor-default'
                }`}
                style={{ width: `${w}px`, height: `${h}px`, touchAction: isDrawingToolActive ? 'none' : 'pan-x pan-y' }}
              >
                <canvas
                  ref={(el) => {
                    if (el) canvasRefs.current.set(origIdx, el);
                    else canvasRefs.current.delete(origIdx);
                  }}
                  className="block w-full h-full"
                />

                {dims && (
                  <>
                    <DrawingCanvasOverlay
                      pageIndex={origIdx}
                      canvasWidth={w}
                      canvasHeight={h}
                      originalWidth={origW}
                      originalHeight={origH}
                      toolMode={toolMode}
                      onSetToolMode={onSetToolMode}
                      drawColor={drawColor}
                      thickness={drawThickness}
                      highlightColor={highlightColor}
                      highlightMode={highlightMode}
                      highlightThickness={highlightThickness}
                      eraserThickness={eraserThickness}
                      eraserColor={eraserColor}
                      onSampleEraserColor={setEraserColor}
                      getPageCanvas={() => canvasRefs.current.get(origIdx)}
                      pendingSignatureDataUrl={pendingSignatureDataUrl}
                      drawings={state.drawings}
                      stamps={state.stamps}
                      strikeouts={state.strikeouts}
                      shapeStrokeColor={shapeStrokeColor}
                      shapeFillColor={shapeFillColor}
                      shapeStrokeWidth={shapeStrokeWidth}
                      onAddDrawing={onAddDrawing}
                      onDeleteDrawing={onDeleteDrawing}
                      onAddStamp={onAddStamp}
                      onUpdateStamp={onUpdateStamp}
                      onDeleteStamp={onDeleteStamp}
                      onAddStrikeout={onAddStrikeout}
                      onDeleteStrikeout={onDeleteStrikeout}
                      onAddShape={onAddShape}
                      onAddSignatureAtCoords={onAddSignatureAtCoords}
                      onOpenSignatureModal={onOpenSignatureModal}
                    />
                    <AcroFormOverlay
                      fields={state.formFields}
                      pageIndex={origIdx}
                      canvasWidth={w}
                      canvasHeight={h}
                      originalWidth={origW}
                      originalHeight={origH}
                      rotation={rot}
                      unrotatedWidth={baseW}
                      unrotatedHeight={baseH}
                      textFontSize={textFontSize}
                      textFontFamily={textFontFamily}
                      textColor={textColor}
                      textIsRedact={textIsRedact}
                      pendingSignatureDataUrl={pendingSignatureDataUrl}
                      onUpdateFieldValue={onUpdateFieldValue}
                      onAddSignatureAtCoords={onAddSignatureAtCoords}
                      onFocusFormField={onFocusFormField}
                    />
                    <TextAnnotationEditor
                      annotations={state.textAnnotations}
                      pageIndex={origIdx}
                      canvasWidth={w}
                      canvasHeight={h}
                      originalWidth={origW}
                      originalHeight={origH}
                      onUpdateAnnotation={onUpdateAnnotation}
                      onDeleteAnnotation={onDeleteAnnotation}
                      onAddAnnotation={onAddAnnotation}
                      isTextMode={toolMode === 'text'}
                      selectedAnnotationId={selectedTextAnnId}
                      onSelectAnnotationId={setSelectedTextAnnId}
                      textColor={textColor}
                      setTextColor={setTextColor}
                      textFontSize={textFontSize}
                      setTextFontSize={setTextFontSize}
                      textFontFamily={textFontFamily}
                      setTextFontFamily={setTextFontFamily}
                      textIsRedact={textIsRedact}
                      setTextIsRedact={setTextIsRedact}
                      textIsUnderline={textIsUnderline}
                      setTextIsUnderline={setTextIsUnderline}
                    />
                    <SignatureOverlay
                      signatures={state.signatures}
                      pageIndex={origIdx}
                      canvasWidth={w}
                      canvasHeight={h}
                      originalWidth={origW}
                      originalHeight={origH}
                      onUpdateSignature={onUpdateSignature}
                      onDeleteSignature={onDeleteSignature}
                    />
                    <ShapeOverlay
                      shapes={state.shapes}
                      pageIndex={origIdx}
                      canvasWidth={w}
                      canvasHeight={h}
                      originalWidth={origW}
                      originalHeight={origH}
                      onUpdateShape={onUpdateShape || (() => {})}
                      onDeleteShape={onDeleteShape || (() => {})}
                    />
                    <ImageStampOverlay
                      imageStamps={state.imageStamps}
                      pageIndex={origIdx}
                      canvasWidth={w}
                      canvasHeight={h}
                      originalWidth={origW}
                      originalHeight={origH}
                      onUpdateImageStamp={onUpdateImageStamp || (() => {})}
                      onDeleteImageStamp={onDeleteImageStamp || (() => {})}
                    />
                  </>
                )}

                {/* Page number badge: 50% transparent */}
                <div className="absolute left-2 sm:-left-14 top-2 bg-slate-900/50 backdrop-blur-sm border border-slate-800/50 text-cyan-300/70 sm:text-slate-400/70 text-[10px] sm:text-[11px] font-mono font-bold px-2 py-0.5 sm:py-1 rounded-full sm:rounded shadow z-30 opacity-50">
                  P.{pageNum}
                </div>

                {/* Close document button: Anchored directly over the page on the top right, transparent like P.1 badge */}
                {onCloseDocument && (
                  <button
                    type="button"
                    onClick={onCloseDocument}
                    className="absolute right-2 sm:-right-14 top-2 bg-slate-900/50 backdrop-blur-sm border border-slate-800/50 text-slate-400/70 hover:text-rose-400 hover:border-rose-500/50 text-[10px] sm:text-[11px] p-1 sm:p-1.5 rounded-full shadow z-30 opacity-50 hover:opacity-100 transition active:scale-95 group"
                    title="Close document"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

      {/* Real-Time Signature Mouse Follower */}
      {toolMode === 'sign' && pendingSignatureDataUrl && mousePos && (
        <div
          className="fixed pointer-events-none z-50 transform -translate-x-1/2 -translate-y-1/2 p-2 bg-white/95 rounded-xl shadow-2xl border-2 border-cyan-500 backdrop-blur-md flex flex-col items-center animate-pulse"
          style={{ left: `${mousePos.x}px`, top: `${mousePos.y}px` }}
        >
          <img src={pendingSignatureDataUrl} alt="Drop Signature" className="h-12 max-w-[160px] object-contain" />
          <span className="text-[10px] bg-slate-900 text-cyan-300 font-bold px-2 py-0.5 rounded shadow mt-1 whitespace-nowrap">
            Click target page to drop signature
          </span>
        </div>
      )}
    </main>

    {/* Quick Paste Modal: Guarantees 100% paste compatibility on web & offline without clipboard restrictions */}
    {isQuickPasteModalOpen && (
      <div
        className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
        onClick={() => setIsQuickPasteModalOpen(false)}
      >
        <div
          className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-5 shadow-2xl animate-scaleUp text-slate-100"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400">
                <Clipboard className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">Paste Text onto Document</h3>
                <p className="text-xs text-slate-400">Paste text from Word, email, browser, or any notes</p>
              </div>
            </div>
            <button
              onClick={() => setIsQuickPasteModalOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-4">
            <textarea
              autoFocus
              value={quickPasteInput}
              onChange={(e) => setQuickPasteInput(e.target.value)}
              placeholder="Press Ctrl+V here to paste your text..."
              className="w-full h-36 bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 font-mono resize-none select-text"
            />
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              Shortcut: You can also press <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-cyan-300 font-mono text-[10px]">Ctrl+V</kbd> anywhere on page
            </span>
            <div className="flex space-x-2">
              <button
                type="button"
                onClick={() => setIsQuickPasteModalOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (quickPasteInput.trim()) {
                    insertPastedText(quickPasteInput.trim());
                    setQuickPasteInput('');
                    setIsQuickPasteModalOpen(false);
                  }
                }}
                disabled={!quickPasteInput.trim()}
                className="px-4 py-1.5 text-xs font-bold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl shadow-lg transition active:scale-95 disabled:opacity-50"
              >
                Insert onto Page
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
    </div>
  );
};
