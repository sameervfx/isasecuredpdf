import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  ShieldCheck, 
  MousePointer, 
  Type, 
  FormInput, 
  PenTool, 
  RotateCw, 
  Download, 
  Upload, 
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Grid,
  FilePlus,
  Combine,
  CheckSquare,
  XSquare,
  Strikethrough,
  Pencil,
  Trash2,
  Printer,
  Save,
  FolderArchive,
  FolderOpen,
  History,
  FileText,
  FileSpreadsheet,
  Mail,
  Image as ImageIcon,
  Presentation,
  Sparkles,
  Send,
  Zap,
  Scissors,
  Award,
  BookOpen,
  FileCheck,
  ScanText,
  Layers,
  Bot,
  XCircle,
  Clock,
  Highlighter,
  Star,
  RotateCcw,
  Eye,
  EyeOff,
  Eraser,
  Underline,
  Square,
  Circle,
  Minus,
  Lock,
  Unlock,
  Crown,
  Camera,
  Smartphone,
  Apple,
  Clipboard,
  Key,
  Palette,
  Edit3
} from 'lucide-react';
import { ToolMode } from '../types/pdf';
import { getSavedSignatures, deleteSavedSignature, SavedSignature } from '../utils/savedSignatures';
import { getRecentFiles, clearRecentFiles, RecentFileItem } from '../utils/recentFiles';
import { ExportFormatType } from './PremiumExportModal';
import { isIOSPlatform, isNativeMobileApp } from '../utils/platform';
import appLogo from '../assets/app_logo.png';

interface HeaderToolbarProps {
  isElectron?: boolean;
  onGoToLandingPage?: () => void;
  onCloseDocument?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  toolMode: ToolMode;
  setToolMode: (mode: ToolMode) => void;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onFitToWidth?: () => void;
  onOpenFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onLoadSample: () => void;
  onOpenSignatureModal: (tab?: 'draw' | 'type' | 'upload') => void;
  onOpenISASign?: (tab?: 'send' | 'verify') => void;
  onOpenWatermarkModal?: () => void;
  onOpenPageManager: () => void;
  onOpenCreateModal: () => void;
  onOpenMergeModal: () => void;
  onOpenSaveMultipleModal: () => void;
  onOpenPremiumExportModal: (format?: ExportFormatType) => void;
  onOpenThemeModal?: () => void;
  onOpenRecentFile?: (fileItem: RecentFileItem) => void;
  onSelectSavedSignature: (dataUrl: string) => void;
  onRotatePage?: (pageIndex: number) => void;
  onSavePDF: () => void;
  onExportPDF: () => void;
  onPrintPDF: () => void;
  isSaving: boolean;
  isExporting: boolean;
  isPrinting: boolean;
  hasDocument: boolean;
  textFontSize?: number;
  setTextFontSize?: (size: number) => void;
  textFontFamily?: string;
  setTextFontFamily?: (fontFamily: string) => void;
  textColor?: string;
  setTextColor?: (color: string) => void;
  textIsRedact?: boolean;
  setTextIsRedact?: (isRedact: boolean) => void;
  textIsUnderline?: boolean;
  setTextIsUnderline?: (isUnderline: boolean) => void;
  shapeStrokeColor?: string;
  setShapeStrokeColor?: (color: string) => void;
  shapeFillColor?: string;
  setShapeFillColor?: (color: string) => void;
  shapeStrokeWidth?: number;
  setShapeStrokeWidth?: (width: number) => void;
  onAddImageStamp?: (img: Omit<import('../types/pdf').ImageStampAnnotation, 'id'>) => void;
  onOpenPasswordModal?: (mode: 'protect' | 'unlock') => void;
  onOpenCompressModal?: () => void;
  onOpenOcrModal?: () => void;
  onOpenScanModal?: () => void;
  onOpenDesktopDownloadModal?: () => void;
  isProActive?: boolean;
  onOpenCheckout?: () => void;
  activeTheme?: import('../utils/themeManager').ThemeConfig;
}

export const HeaderToolbar: React.FC<HeaderToolbarProps> = ({
  activeTheme,
  isElectron = false,
  onGoToLandingPage,
  onCloseDocument,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  toolMode,
  setToolMode,
  currentPage,
  totalPages,
  onPageChange,
  zoom,
  onZoomChange,
  onOpenFile,
  onLoadSample,
  onOpenSignatureModal,
  onOpenISASign,
  onOpenWatermarkModal,
  onOpenPageManager,
  onOpenCreateModal,
  onOpenMergeModal,
  onOpenSaveMultipleModal,
  onOpenPremiumExportModal,
  onOpenThemeModal,
  onOpenRecentFile,
  onSelectSavedSignature,
  onRotatePage,
  onSavePDF,
  onExportPDF,
  onPrintPDF,
  isSaving = false,
  isExporting = false,
  isPrinting = false,
  hasDocument = false,
  textFontSize = 11,
  setTextFontSize,
  textFontFamily,
  setTextFontFamily,
  textColor = '#000000',
  setTextColor,
  textIsRedact = false,
  setTextIsRedact,
  textIsUnderline,
  setTextIsUnderline,
  shapeStrokeColor,
  setShapeStrokeColor,
  shapeFillColor,
  setShapeFillColor,
  shapeStrokeWidth,
  setShapeStrokeWidth,
  onAddImageStamp,
  onOpenPasswordModal,
  onOpenCompressModal,
  onOpenOcrModal,
  onOpenScanModal,
  onOpenDesktopDownloadModal,
  isProActive = false,
  onOpenCheckout,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const [isFileMenuOpen, setIsFileMenuOpen] = useState(false);
  const [isRecentSubmenuOpen, setIsRecentSubmenuOpen] = useState(false);
  const [recentSubmenuPos, setRecentSubmenuPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const [isTextDropdownOpen, setIsTextDropdownOpen] = useState(false);
  const [isSignDropdownOpen, setIsSignDropdownOpen] = useState(false);
  const [isAnnotateDropdownOpen, setIsAnnotateDropdownOpen] = useState(false);
  const [isSecurityDropdownOpen, setIsSecurityDropdownOpen] = useState(false);
  const [isMoreToolsOpen, setIsMoreToolsOpen] = useState(false);
  const [savedSigs, setSavedSigs] = useState<SavedSignature[]>([]);
  const [recentFilesList, setRecentFilesList] = useState<RecentFileItem[]>([]);
  const [popoverPos, setPopoverPos] = useState<{ name: string; left: number; top: number }>({ name: '', left: 0, top: 0 });
  const [headerFontSizeStr, setHeaderFontSizeStr] = useState<string>(String(textFontSize || 11));
  useEffect(() => {
    setHeaderFontSizeStr(String(textFontSize || 11));
  }, [textFontSize]);

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      if (!dataUrl) return;

      const img = new Image();
      img.onload = () => {
        const aspect = img.width / img.height;
        let initW = 160;
        let initH = Math.round(160 / aspect);
        if (initH > 200) {
          initH = 200;
          initW = Math.round(200 * aspect);
        }

        if (onAddImageStamp) {
          onAddImageStamp({
            pageIndex: Math.max(0, currentPage - 1),
            x: 100,
            y: 150,
            width: initW,
            height: initH,
            dataUrl,
            imageType: file.type.includes('png') ? 'png' : 'jpeg',
          });
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };
  
  const textDropdownRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const annotateDropdownRef = useRef<HTMLDivElement>(null);
  const securityDropdownRef = useRef<HTMLDivElement>(null);
  const moreToolsRef = useRef<HTMLDivElement>(null);
  const fileMenuRef = useRef<HTMLDivElement>(null);

  const toggleDropdown = (
    name: 'text' | 'annotate' | 'sign' | 'security' | 'tools' | 'file',
    ref: React.RefObject<HTMLDivElement>,
    popoverWidth = 256
  ) => {
    if (popoverPos.name === name) {
      setPopoverPos({ name: '', left: 0, top: 0 });
      setIsTextDropdownOpen(false);
      setIsAnnotateDropdownOpen(false);
      setIsSignDropdownOpen(false);
      setIsSecurityDropdownOpen(false);
      setIsMoreToolsOpen(false);
      setIsFileMenuOpen(false);
      return;
    }

    if (ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const vw = typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.width : window.innerWidth;
      const vLeft = typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.offsetLeft : 0;
      const vTop = typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.offsetTop : 0;
      const effectiveWidth = Math.min(popoverWidth, vw - 16);
      const idealLeft = rect.left + rect.width / 2 - effectiveWidth / 2;
      const left = Math.max(vLeft + 8, Math.min(vLeft + vw - effectiveWidth - 8, idealLeft));
      const top = Math.max(vTop + 8, rect.bottom + 6);
      setPopoverPos({ name, left, top });
    }

    setIsTextDropdownOpen(name === 'text');
    setIsAnnotateDropdownOpen(name === 'annotate');
    setIsSignDropdownOpen(name === 'sign');
    setIsSecurityDropdownOpen(name === 'security');
    setIsMoreToolsOpen(name === 'tools');
    setIsFileMenuOpen(name === 'file');
  };

  // Keep open popover aligned to trigger if viewport scrolls/resizes
  useEffect(() => {
    if (!popoverPos.name) return;
    const handleReposition = () => {
      let targetRef: React.RefObject<HTMLDivElement> | null = null;
      let width = 256;
      if (popoverPos.name === 'text') { targetRef = textDropdownRef; width = 224; }
      else if (popoverPos.name === 'annotate') { targetRef = annotateDropdownRef; width = 256; }
      else if (popoverPos.name === 'sign') { targetRef = dropdownRef; width = 224; }
      else if (popoverPos.name === 'security') { targetRef = securityDropdownRef; width = 288; }
      else if (popoverPos.name === 'tools') { targetRef = moreToolsRef; width = 280; }
      else if (popoverPos.name === 'file') { targetRef = fileMenuRef; width = 208; }

      if (targetRef?.current) {
        const rect = targetRef.current.getBoundingClientRect();
        const vw = typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.width : window.innerWidth;
        const vLeft = typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.offsetLeft : 0;
        const vTop = typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.offsetTop : 0;
        const effectiveWidth = Math.min(width, vw - 16);
        const idealLeft = rect.left + rect.width / 2 - effectiveWidth / 2;
        const left = Math.max(vLeft + 8, Math.min(vLeft + vw - effectiveWidth - 8, idealLeft));
        const top = Math.max(vTop + 8, rect.bottom + 6);
        setPopoverPos((prev) => ({ ...prev, left, top }));
      }
    };

    window.addEventListener('resize', handleReposition, { passive: true });
    window.addEventListener('scroll', handleReposition, { capture: true, passive: true });
    if (typeof window !== 'undefined' && window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleReposition);
      window.visualViewport.addEventListener('scroll', handleReposition);
    }
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, { capture: true });
      if (typeof window !== 'undefined' && window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleReposition);
        window.visualViewport.removeEventListener('scroll', handleReposition);
      }
    };
  }, [popoverPos.name]);

  // Sync saved signatures & recent files whenever dropdown opens
  useEffect(() => {
    if (isSignDropdownOpen) {
      setSavedSigs(getSavedSignatures());
    }
  }, [isSignDropdownOpen]);

  useEffect(() => {
    if (isFileMenuOpen) {
      setRecentFilesList(getRecentFiles());
    }
  }, [isFileMenuOpen]);

  // Click/Touch/Resize outside to close dropdowns cleanly
  useEffect(() => {
    const handleCloseAll = () => {
      setPopoverPos({ name: '', left: 0, top: 0 });
      setIsTextDropdownOpen(false);
      setIsAnnotateDropdownOpen(false);
      setIsSignDropdownOpen(false);
      setIsSecurityDropdownOpen(false);
      setIsMoreToolsOpen(false);
      setIsFileMenuOpen(false);
      setIsRecentSubmenuOpen(false);
    };

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const rawTarget = e.target as Node | null;
      const target = (rawTarget instanceof Element ? rawTarget : rawTarget?.parentElement) as HTMLElement | null;
      const isClickOnPopover = target?.closest('[data-popover="true"]');
      const isClickInsideTrigger =
        (textDropdownRef.current && textDropdownRef.current.contains(rawTarget)) ||
        (annotateDropdownRef.current && annotateDropdownRef.current.contains(rawTarget)) ||
        (dropdownRef.current && dropdownRef.current.contains(rawTarget)) ||
        (securityDropdownRef.current && securityDropdownRef.current.contains(rawTarget)) ||
        (moreToolsRef.current && moreToolsRef.current.contains(rawTarget)) ||
        (fileMenuRef.current && fileMenuRef.current.contains(rawTarget));

      if (!isClickOnPopover && !isClickInsideTrigger) {
        handleCloseAll();
      }
    };

    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('touchstart', handleClickOutside, { passive: true });
    window.addEventListener('resize', handleCloseAll);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('touchstart', handleClickOutside);
      window.removeEventListener('resize', handleCloseAll);
    };
  }, []);

  const handleToolSelect = (mode: ToolMode) => {
    setToolMode(mode);
  };

  const isAnnotateActive = ['draw', 'highlight', 'eraser', 'strikeout', 'checkmark', 'crossmark', 'form', 'line', 'rectangle', 'oval'].includes(toolMode);

  const handleDeleteSavedSig = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = deleteSavedSignature(id);
    setSavedSigs(updated);
  };

  const handlePickSavedSig = (dataUrl: string) => {
    onSelectSavedSignature(dataUrl);
    setIsSignDropdownOpen(false);
  };

  const isLight = activeTheme?.id === 'light_pearl' || activeTheme?.id === 'gold_sunlight';

  return (
    <header
      style={{ paddingTop: 'max(env(safe-area-inset-top, 12px), 12px)' }}
      className={`border-b ${isLight ? 'border-slate-300 bg-white/95 text-slate-900 shadow-md' : 'border-slate-800 bg-slate-900/95 text-slate-100'} backdrop-blur-md flex flex-col lg:flex-row lg:items-center justify-between px-2 xl:px-4 pb-2 lg:pb-0 lg:h-16 sticky top-0 z-30 select-none gap-2 lg:gap-1.5 transition-colors duration-500`}
    >
      <div className="flex items-center justify-between w-full lg:w-auto max-w-full overflow-x-auto no-scrollbar gap-2 shrink-0">
        {/* Brand & File Menu */}
        <div className="flex items-center space-x-1.5 sm:space-x-2 xl:space-x-3 min-w-0 shrink-0">
        <div className="w-8 h-8 xl:w-9 xl:h-9 rounded-xl overflow-hidden shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-500/30 flex items-center justify-center bg-slate-900 flex-shrink-0">
          <img src={appLogo} alt="ISASecuredPDF Suite Logo" className="w-full h-full object-cover" />
        </div>
        <div>
          <div className="flex items-center space-x-2 xl:space-x-3 gap-2">
            <div className="flex flex-col justify-center min-w-0">
              <h1
                onClick={isElectron || !onGoToLandingPage ? onCloseDocument : onGoToLandingPage}
                className={`font-extrabold text-xs sm:text-sm xl:text-base tracking-tight ${isLight ? 'text-slate-900 hover:text-cyan-700' : 'text-white hover:text-cyan-400'} cursor-pointer transition truncate max-w-[90px] xs:max-w-[120px] xl:max-w-none`}
                title={isElectron || !onGoToLandingPage ? "Open / Close Workspace" : "Return to Landing Page"}
              >
                ISASecuredPDF Suite
              </h1>
            </div>

            {/* File Menu Dropdown */}
            <div className="relative ml-1.5 xl:ml-3 shrink-0" ref={fileMenuRef}>
              <button
                onClick={() => toggleDropdown('file', fileMenuRef, 220)}
                className={`inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition shadow-sm shrink-0 border ${
                  isFileMenuOpen
                    ? 'bg-slate-800 text-cyan-400 border-cyan-500/40 shadow-cyan-500/10'
                    : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border-slate-700/60'
                }`}
                title="File Operations & Document History"
              >
                <span className="w-5 h-5 rounded-md bg-gradient-to-b from-slate-600 to-slate-800 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                  <FolderOpen className="w-3 h-3 text-cyan-300 drop-shadow-sm" />
                </span>
                <span>File</span>
                <ChevronDown className="w-3 h-3 text-slate-400 ml-0.5" />
              </button>

              {isFileMenuOpen && popoverPos.name === 'file' && createPortal(
                <div
                  data-popover="true"
                  style={{
                    position: 'fixed',
                    left: `${popoverPos.left}px`,
                    top: `${popoverPos.top}px`,
                    zIndex: 999999,
                  }}
                  className="w-48 sm:w-52 max-w-[calc(100vw-16px)] max-h-[85vh] overflow-y-auto bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-1.5 flex flex-col space-y-1 text-xs opacity-100 ring-1 ring-cyan-500/30 text-slate-100 touch-manipulation"
                >
                  {/* File Operations */}
                  <button
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      onOpenCreateModal();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition"
                  >
                    <div className="flex items-center space-x-2.5">
                      <FilePlus className="w-4 h-4 text-cyan-400" />
                      <span>New Blank PDF...</span>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      onOpenMergeModal();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition"
                  >
                    <div className="flex items-center space-x-2.5">
                      <Combine className="w-4 h-4 text-purple-400" />
                      <span>Combine / Merge PDFs...</span>
                    </div>
                  </button>

                  <button
                    onClick={async () => {
                      setIsFileMenuOpen(false);
                      if (isElectron && window.electronAPI?.showOpenDialog) {
                        await window.electronAPI.showOpenDialog();
                      } else {
                        fileInputRef.current?.click();
                      }
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition"
                  >
                    <div className="flex items-center space-x-2.5">
                      <FolderOpen className="w-4 h-4 text-blue-400" />
                      <span>Open PDF...</span>
                    </div>
                    <span className="text-[10px] text-slate-500">Ctrl+O</span>
                  </button>

                  {/* Open Recent Right-Side Flyout Trigger */}
                  <div className="flex flex-col">
                    <button
                      type="button"
                      onMouseEnter={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const flyoutW = 256;
                        const preferredLeft = rect.right + 8;
                        const clampedLeft = Math.min(preferredLeft, window.innerWidth - flyoutW - 12);
                        const clampedTop = Math.min(rect.top, window.innerHeight - 280);
                        setRecentSubmenuPos({ left: Math.max(8, clampedLeft), top: Math.max(8, clampedTop) });
                        setIsRecentSubmenuOpen(true);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        const rect = e.currentTarget.getBoundingClientRect();
                        const flyoutW = 256;
                        const preferredLeft = rect.right + 8;
                        const clampedLeft = Math.min(preferredLeft, window.innerWidth - flyoutW - 12);
                        const clampedTop = Math.min(rect.top, window.innerHeight - 280);
                        setRecentSubmenuPos({ left: Math.max(8, clampedLeft), top: Math.max(8, clampedTop) });
                        setIsRecentSubmenuOpen(!isRecentSubmenuOpen);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-white rounded-xl transition ${
                        isRecentSubmenuOpen ? 'bg-slate-800' : 'hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5">
                        <History className="w-4 h-4 text-amber-400" />
                        <span>Open Recent</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>

                    {/* Open Recent Right-Side Portal Flyout (Never clipped by overflow-y-auto and never covers File tools) */}
                    {isRecentSubmenuOpen && createPortal(
                      <div
                        data-popover="true"
                        style={{
                          position: 'fixed',
                          left: `${recentSubmenuPos.left}px`,
                          top: `${recentSubmenuPos.top}px`,
                          zIndex: 1000000,
                        }}
                        className="w-60 sm:w-64 max-w-[calc(100vw-16px)] max-h-[65vh] overflow-y-auto bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-2 flex flex-col space-y-1 ring-1 ring-cyan-500/30 text-slate-100 animate-fadeIn touch-manipulation"
                      >
                        <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between border-b border-slate-800 pb-1.5 mb-1">
                          <span>Recent Documents</span>
                          {recentFilesList.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                clearRecentFiles();
                                setRecentFilesList([]);
                              }}
                              className="text-rose-400 hover:underline"
                            >
                              Clear
                            </button>
                          )}
                        </div>

                        {recentFilesList.length === 0 ? (
                          <p className="text-xs text-slate-500 px-2 py-2 italic">No recent files opened yet</p>
                        ) : (
                          recentFilesList.map((item) => (
                            <button
                              type="button"
                              key={item.id}
                              onClick={() => {
                                setIsFileMenuOpen(false);
                                setIsRecentSubmenuOpen(false);
                                if (onOpenRecentFile) onOpenRecentFile(item);
                              }}
                              className="w-full text-left px-2.5 py-2 hover:bg-slate-800 rounded-lg transition flex flex-col group"
                            >
                              <span className="text-xs font-semibold text-slate-200 group-hover:text-cyan-300 truncate" title={item.filePath || item.name}>
                                {item.name}
                              </span>
                              <span className="text-[10px] text-slate-500 flex items-center mt-0.5">
                                <Clock className="w-3 h-3 mr-1 text-slate-500" />
                                {new Date(item.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })} • {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </button>
                          ))
                        )}
                      </div>,
                      document.body
                    )}
                  </div>

                  <div className="my-1 border-t border-slate-800" />

                  {/* Save Actions */}
                  <button
                    disabled={!hasDocument || isSaving}
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      onSavePDF();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition disabled:opacity-40"
                  >
                    <div className="flex items-center space-x-2.5">
                      <Save className="w-4 h-4 text-emerald-400" />
                      <span>Save</span>
                    </div>
                    <span className="text-[10px] text-slate-500">Ctrl+S</span>
                  </button>

                  <button
                    disabled={!hasDocument || isExporting}
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      onExportPDF();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition disabled:opacity-40"
                  >
                    <div className="flex items-center space-x-2.5">
                      <Download className="w-4 h-4 text-cyan-400" />
                      <span>Save As PDF...</span>
                    </div>
                  </button>

                  <button
                    disabled={!hasDocument}
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      onOpenSaveMultipleModal();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition disabled:opacity-40"
                  >
                    <div className="flex items-center space-x-2.5">
                      <FolderArchive className="w-4 h-4 text-purple-400" />
                      <span>Split / Save Multiple PDFs (ZIP)...</span>
                    </div>
                  </button>

                  <button
                    disabled={!hasDocument || isPrinting}
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      onPrintPDF();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition disabled:opacity-40"
                  >
                    <div className="flex items-center space-x-2.5">
                      <Printer className="w-4 h-4 text-indigo-400" />
                      <span>Print PDF...</span>
                    </div>
                  </button>

                  <button
                    disabled={!hasDocument}
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      if (onCloseDocument) onCloseDocument();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-rose-400 hover:bg-rose-950/40 rounded-xl transition disabled:opacity-40 group"
                  >
                    <div className="flex items-center space-x-2.5">
                      <XCircle className="w-4 h-4 text-rose-400 group-hover:scale-110 transition" />
                      <span>Close Document</span>
                    </div>
                    <span className="text-[10px] text-rose-400/70">Discard/Exit</span>
                  </button>

                  <div className="my-1 border-t border-slate-800" />

                  {/* Premium Export Suite Section */}
                  <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-cyan-400 flex items-center space-x-1">
                    <Sparkles className="w-3 h-3 text-cyan-400" />
                    <span>Premium Exports (PRO)</span>
                  </div>

                  <button
                    disabled={!hasDocument}
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      onOpenPremiumExportModal('docx');
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition disabled:opacity-40"
                  >
                    <FileText className="w-4 h-4 text-blue-400" />
                    <span>Export to Word (.docx)...</span>
                  </button>

                  <button
                    disabled={!hasDocument}
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      onOpenPremiumExportModal('xlsx');
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition disabled:opacity-40"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    <span>Export to Excel (.xlsx)...</span>
                  </button>

                  <button
                    disabled={!hasDocument}
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      onOpenPremiumExportModal('png');
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition disabled:opacity-40"
                  >
                    <ImageIcon className="w-4 h-4 text-purple-400" />
                    <span>Export to Images (JPG, PNG, TIFF)...</span>
                  </button>

                  <button
                    disabled={!hasDocument}
                    onClick={() => {
                      setIsFileMenuOpen(false);
                      onOpenPremiumExportModal('pptx');
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 text-left font-semibold text-white hover:bg-slate-800 rounded-xl transition disabled:opacity-40"
                  >
                    <Presentation className="w-4 h-4 text-amber-400" />
                    <span>Export to PowerPoint (.pptx)...</span>
                  </button>

                  <div className="my-1 border-t border-slate-800" />

                  {onOpenThemeModal && (
                    <button
                      onClick={() => {
                        setIsFileMenuOpen(false);
                        onOpenThemeModal();
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-slate-200 hover:bg-slate-800 rounded-xl transition"
                    >
                      <div className="flex items-center space-x-2.5">
                        <Palette className="w-4 h-4 text-teal-400" />
                        <span>Appearance & Themes...</span>
                      </div>
                      <span className="text-[9px] font-bold uppercase tracking-wider text-teal-400 bg-teal-500/10 px-1.5 py-0.5 rounded border border-teal-500/20">
                        THEME
                      </span>
                    </button>
                  )}

                  {onOpenCheckout && (
                    <button
                      onClick={() => {
                        setIsFileMenuOpen(false);
                        onOpenCheckout();
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-left font-semibold text-amber-300 hover:bg-slate-800 rounded-xl transition"
                    >
                      <div className="flex items-center space-x-2.5">
                        <Crown className="w-4 h-4 text-amber-400" />
                        <span>{isProActive ? "License & Activation (Pro Active)" : (isElectron ? "Enter License Key / Activate..." : "Upgrade to Pro / License Key...")}</span>
                      </div>
                      <span className="text-[9px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/30">
                        {isProActive ? "PRO" : "KEY"}
                      </span>
                    </button>
                  )}

                  <a
                    href="mailto:support@isasecuredpdf.com"
                    onClick={() => setIsFileMenuOpen(false)}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 text-left font-semibold text-cyan-300 hover:bg-slate-800 rounded-xl transition"
                  >
                    <Mail className="w-4 h-4 text-cyan-400" />
                    <span>Support: support@isasecuredpdf.com</span>
                  </a>
                </div>,
                document.body
              )}
            </div>

            {/* Hidden file inputs must always be mounted for desktop & web */}
            <input type="file" ref={fileInputRef} onChange={onOpenFile} accept="application/pdf" className="hidden" />
            <input type="file" ref={imageFileInputRef} onChange={handleImageFileSelect} accept="image/png, image/jpeg, image/jpg" className="hidden" />

            {!isElectron && onGoToLandingPage && (
              <button
                onClick={onGoToLandingPage}
                className="inline-flex items-center px-2.5 py-1 sm:px-3 sm:py-1 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition shrink-0 shadow-sm"
                title="Return to Landing Page"
              >
                Home
              </button>
            )}

            <span className="hidden 2xl:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
              <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 mr-1" />
              100% Offline
            </span>
          </div>
        </div>

        {/* Mobile-Only Action Buttons in Row 1 */}
        <div className="flex lg:hidden items-center space-x-1 shrink-0 ml-auto">
          {onOpenThemeModal && (
            <button
              type="button"
              onClick={onOpenThemeModal}
              title="Switch Theme"
              aria-label="Switch Theme"
              className="p-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 transition active:scale-95 shrink-0"
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-teal-500 to-emerald-700 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)]">
                <Palette className="w-3 h-3 text-white drop-shadow-sm" />
              </span>
            </button>
          )}
          {hasDocument && (
            <>
              {onOpenCheckout && (
                <button
                  type="button"
                  onClick={onOpenCheckout}
                  className={`inline-flex items-center px-2 py-1 rounded-full text-[10px] font-bold transition shadow-sm shrink-0 ${
                    isProActive
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                      : 'bg-gradient-to-r from-amber-500/20 to-cyan-500/20 text-white border border-cyan-500/40'
                  }`}
                  title={isProActive ? "Pro Active" : "Enter License Key"}
                >
                  {isProActive ? (
                    <>
                      <Crown className="w-3 h-3 text-amber-400 mr-1" />
                      <span>Pro</span>
                    </>
                  ) : (
                    <>
                      <Key className="w-3 h-3 text-cyan-400 mr-1" />
                      <span>Key</span>
                    </>
                  )}
                </button>
              )}
              <button
                onClick={onPrintPDF}
                disabled={isPrinting}
                title="Print Document"
                className="flex items-center space-x-1 px-2 py-1 bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white text-xs font-bold rounded-lg border border-slate-700 transition active:scale-95 disabled:opacity-50"
              >
                <Printer className="w-3.5 h-3.5 text-indigo-400" />
                <span>{isPrinting ? '...' : 'Print'}</span>
              </button>

              <button
                onClick={onExportPDF}
                disabled={isExporting}
                title="Export PDF"
                className="flex items-center space-x-1 px-2.5 py-1 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold rounded-lg shadow-md border border-cyan-400/30 transition active:scale-95 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExporting ? '...' : 'Export'}</span>
              </button>
            </>
          )}
        </div>
      </div>
      </div>

      {/* Center Toolbar Tool Modes: Dedicated 2nd Row on Mobile, Flex Centered on Desktop (Zero Overlap Guaranteed) */}
      {hasDocument && (
        <div className="w-full lg:w-auto lg:flex-1 lg:flex lg:justify-center min-w-0 z-20 px-1">
          <div className="bg-slate-950/95 p-1 rounded-xl border border-slate-800/80 shadow-md relative w-full lg:max-w-fit overflow-x-auto no-scrollbar whitespace-nowrap">
            <div className="flex items-center space-x-1 flex-nowrap overflow-x-auto no-scrollbar touch-pan-x w-full py-0.5 px-0.5 justify-start">
            {/* Select Mode */}
            <button
              onClick={() => handleToolSelect('select')}
              title="Select & Navigate (S)"
              className={`flex items-center space-x-1.5 px-2 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 ${
                toolMode === 'select'
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md ring-1 ring-cyan-400/40'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-cyan-400 to-blue-600 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                <MousePointer className="w-3 h-3 text-white drop-shadow-sm" />
              </span>
              <span>Select</span>
            </button>

            {/* Edit / Redact Text Dropdown */}
            <div className="relative shrink-0 flex items-center" ref={textDropdownRef}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (isNativeMobileApp()) {
                    handleToolSelect('text');
                    toggleDropdown('text', textDropdownRef, 256);
                  } else {
                    handleToolSelect('text');
                  }
                }}
                title="Edit Existing Text & Type on PDF (T) - Hover any text to edit in-place, or click anywhere to type"
                className={`flex items-center space-x-1.5 px-2 py-1 rounded-l-lg text-xs font-semibold transition-all ${
                  toolMode === 'text'
                    ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md ring-1 ring-cyan-400/40'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <span className="w-5 h-5 rounded-md bg-gradient-to-b from-indigo-400 to-indigo-600 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                  <Type className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />
                </span>
                <span>Text</span>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleToolSelect('text');
                  toggleDropdown('text', textDropdownRef, 256);
                }}
                title="Text style & formatting options"
                className={`px-1.5 py-1 rounded-r-lg text-xs font-semibold transition-all border-l border-slate-700/60 ${
                  toolMode === 'text' || (isTextDropdownOpen && popoverPos.name === 'text')
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <ChevronDown className="w-3 h-3 text-slate-300" />
              </button>

              {/* Text Formatting Options Dropdown Popover (Desktop, Web & Mobile) */}
              {isTextDropdownOpen && popoverPos.name === 'text' && createPortal(
                <div
                  data-popover="true"
                  style={{
                    position: 'fixed',
                    left: `${popoverPos.left}px`,
                    top: `${popoverPos.top}px`,
                    zIndex: 999999,
                  }}
                  className="w-64 max-w-[calc(100vw-16px)] bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-2.5 flex flex-col space-y-2 animate-fadeIn opacity-100 ring-1 ring-cyan-500/30 text-slate-100 touch-manipulation"
                >
                  {/* Mode Selector: Edit Existing Text vs Write New Text */}
                  <div className="flex flex-col space-y-1 pb-2 border-b border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setToolMode('text');
                        setTextIsRedact && setTextIsRedact(true);
                        setIsTextDropdownOpen(false);
                      }}
                      className={`w-full text-left p-2 rounded-xl transition flex items-start space-x-2.5 ${
                        toolMode === 'text' && textIsRedact
                          ? 'bg-cyan-500/20 border border-cyan-400/60 text-white shadow-sm'
                          : 'hover:bg-slate-900 border border-transparent text-slate-200'
                      }`}
                    >
                      <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 mt-0.5 shrink-0">
                        <Edit3 className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-white flex items-center">
                          Edit Existing Text
                          <span className="ml-1.5 px-1 py-0.2 bg-cyan-500/30 text-[9px] text-cyan-300 rounded font-normal">In-Place</span>
                        </span>
                        <span className="text-[10px] text-slate-400 leading-tight mt-0.5">
                          Click any printed text on the PDF to edit numbers, names or words directly
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setToolMode('text');
                        setTextIsRedact && setTextIsRedact(false);
                        setIsTextDropdownOpen(false);
                      }}
                      className={`w-full text-left p-2 rounded-xl transition flex items-start space-x-2.5 ${
                        toolMode === 'text' && !textIsRedact
                          ? 'bg-blue-600/20 border border-blue-400/60 text-white shadow-sm'
                          : 'hover:bg-slate-900 border border-transparent text-slate-200'
                      }`}
                    >
                      <div className="p-1.5 rounded-lg bg-blue-500/20 text-blue-400 mt-0.5 shrink-0">
                        <Type className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-white">Write New Text</span>
                        <span className="text-[10px] text-slate-400 leading-tight mt-0.5">
                          Click anywhere on the document to add a new text box or comment
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* Row 1: Font Family Selector */}
                  <select
                    value={textFontFamily || "'Times New Roman', Times, serif"}
                    onChange={(e) => setTextFontFamily && setTextFontFamily(e.target.value)}
                    className="bg-slate-900 text-slate-100 border border-slate-700 rounded-lg px-2 py-1 text-xs font-semibold hover:border-cyan-500 transition w-full"
                  >
                    <option value="'Nunito', 'VAG Rounded', sans-serif">Nunito (Modern)</option>
                    <option value="'Times New Roman', Times, serif">Times New Roman</option>
                    <option value="Arial, Helvetica, sans-serif">Arial / Sans</option>
                    <option value="'Courier New', Courier, monospace">Courier New</option>
                    <option value="Georgia, serif">Georgia</option>
                    <option value="Garamond, serif">Garamond</option>
                    <option value="Verdana, sans-serif">Verdana</option>
                    <option value="Impact, Charcoal, sans-serif">Impact (Bold)</option>
                  </select>

                  {/* Row 2: Font Size Stepper (0.2 pt step) & Colors Inline */}
                  <div className="flex items-center justify-between gap-1.5">
                    {/* Stepper with Direct Number Input */}
                    <div className="flex items-center space-x-0.5 bg-slate-900 border border-slate-800 rounded-lg px-1.5 py-0.5 shrink-0">
                      <button
                        onClick={() => {
                          const cur = parseFloat(headerFontSizeStr) || textFontSize || 11;
                          const next = Math.max(1, Math.round((cur - 0.2) * 10) / 10);
                          setHeaderFontSizeStr(String(next));
                          setTextFontSize && setTextFontSize(next);
                        }}
                        className="px-1.5 py-0.5 text-slate-400 hover:text-white font-bold text-xs"
                        title="Decrease Font Size (-0.2 pt)"
                      >
                        -
                      </button>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={headerFontSizeStr}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHeaderFontSizeStr(val);
                          const n = parseFloat(val);
                          if (!isNaN(n) && n > 0 && n <= 500) {
                            setTextFontSize && setTextFontSize(n);
                          }
                        }}
                        onBlur={() => {
                          const n = parseFloat(headerFontSizeStr);
                          if (isNaN(n) || n < 1) {
                            setHeaderFontSizeStr(String(textFontSize || 11));
                          } else {
                            const clamped = Math.max(1, Math.min(500, Math.round(n * 10) / 10));
                            setHeaderFontSizeStr(String(clamped));
                            setTextFontSize && setTextFontSize(clamped);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            (e.target as HTMLInputElement).blur();
                          }
                        }}
                        className="w-8 bg-transparent text-cyan-300 font-mono font-bold text-xs text-center border-0 outline-none p-0 select-text"
                        title="Direct Font Size (pt)"
                      />
                      <span className="text-[9px] font-mono text-slate-400 select-none pr-0.5">pt</span>
                      <button
                        onClick={() => {
                          const cur = parseFloat(headerFontSizeStr) || textFontSize || 11;
                          const next = Math.min(500, Math.round((cur + 0.2) * 10) / 10);
                          setHeaderFontSizeStr(String(next));
                          setTextFontSize && setTextFontSize(next);
                        }}
                        className="px-1.5 py-0.5 text-slate-400 hover:text-white font-bold text-xs"
                        title="Increase Font Size (+0.2 pt)"
                      >
                        +
                      </button>
                    </div>

                    {/* Quick Swatches & Color Picker */}
                    <div className="flex items-center space-x-1 bg-slate-900 border border-slate-800 rounded-lg px-1.5 py-1">
                      {['#000000', '#1e3a8a', '#dc2626', '#58595b'].map((c) => (
                        <button
                          key={c}
                          onClick={() => setTextColor && setTextColor(c)}
                          style={{ backgroundColor: c }}
                          className={`w-3.5 h-3.5 rounded-full border transition ${
                            textColor === c ? 'border-white scale-125 ring-1 ring-cyan-400' : 'border-slate-600 opacity-80'
                          }`}
                        />
                      ))}
                      <label className="cursor-pointer flex items-center">
                        <input
                          type="color"
                          value={textColor || '#58595b'}
                          onChange={(e) => setTextColor && setTextColor(e.target.value)}
                          className="w-3.5 h-3.5 rounded border-0 p-0 bg-transparent cursor-pointer"
                          title="Custom Color"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Row 3: Underline & Whiteout Buttons Side by Side */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => setTextIsUnderline && setTextIsUnderline(!textIsUnderline)}
                      className={`py-1 px-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center space-x-1 transition border ${
                        textIsUnderline
                          ? 'bg-cyan-500 text-white border-cyan-400 shadow'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                      }`}
                    >
                      <Underline className="w-3 h-3" />
                      <span>Underline</span>
                    </button>
                    <button
                      onClick={() => setTextIsRedact && setTextIsRedact(!textIsRedact)}
                      className={`py-1 px-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center space-x-1 transition border ${
                        textIsRedact
                          ? 'bg-white text-slate-900 border-white shadow'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                      }`}
                    >
                      {textIsRedact ? <EyeOff className="w-3 h-3 text-red-600" /> : <Eye className="w-3 h-3 text-cyan-400" />}
                      <span>Whiteout</span>
                    </button>
                  </div>

                  {/* Row 4: Paste Clipboard Text Quick Button */}
                  <button
                    onClick={async () => {
                      setIsTextDropdownOpen(false);
                      try {
                        if (navigator.clipboard && navigator.clipboard.readText) {
                          const text = await navigator.clipboard.readText();
                          if (text && text.trim()) {
                            window.dispatchEvent(new CustomEvent('isa-paste-text', { detail: { text: text.trim() } }));
                            return;
                          }
                        }
                      } catch (e) {}
                      window.dispatchEvent(new CustomEvent('isa-open-quick-paste'));
                    }}
                    className="w-full py-1.5 px-2 bg-gradient-to-r from-cyan-600/40 to-blue-600/40 hover:from-cyan-600 hover:to-blue-600 text-cyan-200 hover:text-white rounded-lg text-xs font-bold flex items-center justify-center space-x-1.5 transition border border-cyan-500/40 shadow mt-1"
                    title="Paste text from clipboard onto the active PDF page (Ctrl+V)"
                  >
                    <Clipboard className="w-3.5 h-3.5" />
                    <span>Paste Text (Ctrl+V)</span>
                  </button>
                </div>,
                document.body
              )}
            </div>

          {/* Annotate & Markups Dropdown */}
          <div className="relative shrink-0" ref={annotateDropdownRef}>
            <button
              onClick={() => toggleDropdown('annotate', annotateDropdownRef, 256)}
              title="Annotations, Markups, Vector Shapes, Stamps & Forms"
              className={`flex items-center space-x-1.5 px-2 py-1 rounded-lg text-xs font-semibold transition-all ${
                isAnnotateActive || (isAnnotateDropdownOpen && popoverPos.name === 'annotate')
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md ring-1 ring-cyan-400/40'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-emerald-400 to-teal-600 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                {toolMode === 'draw' && <Pencil className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
                {toolMode === 'highlight' && <Highlighter className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
                {toolMode === 'eraser' && <Eraser className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
                {toolMode === 'strikeout' && <Strikethrough className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
                {toolMode === 'checkmark' && <CheckSquare className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
                {toolMode === 'crossmark' && <XSquare className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
                {toolMode === 'form' && <FormInput className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
                {toolMode === 'line' && <Minus className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
                {toolMode === 'rectangle' && <Square className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
                {toolMode === 'oval' && <Circle className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
                {!isAnnotateActive && <Pencil className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />}
              </span>
              <span>
                {toolMode === 'draw'
                  ? 'Draw'
                  : toolMode === 'highlight'
                  ? 'Highlight'
                  : toolMode === 'eraser'
                  ? 'Eraser'
                  : toolMode === 'strikeout'
                  ? 'Cross Out'
                  : toolMode === 'checkmark'
                  ? 'Check ✓'
                  : toolMode === 'crossmark'
                  ? 'Cross ✕'
                  : toolMode === 'form'
                  ? 'Fill Form'
                  : toolMode === 'line'
                  ? 'Line'
                  : toolMode === 'rectangle'
                  ? 'Rectangle'
                  : toolMode === 'oval'
                  ? 'Oval'
                  : 'Annotate'}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400 ml-0.5" />
            </button>

            {/* Annotate Dropdown Popover */}
            {isAnnotateDropdownOpen && popoverPos.name === 'annotate' && createPortal(
              <div
                data-popover="true"
                style={{
                  position: 'fixed',
                  left: `${popoverPos.left}px`,
                  top: `${popoverPos.top}px`,
                  zIndex: 999999,
                }}
                className="w-64 max-w-[calc(100vw-16px)] max-h-[85vh] overflow-y-auto bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-2.5 flex flex-col space-y-1 opacity-100 ring-1 ring-cyan-500/30 text-slate-100 animate-fadeIn touch-manipulation"
              >
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-1 mb-1">
                  Markups & Freehand
                </div>

                <button
                  onClick={() => {
                    handleToolSelect('draw');
                    setIsAnnotateDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs font-semibold rounded-xl transition ${
                    toolMode === 'draw' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Pencil className="w-4 h-4 text-yellow-400" />
                    <span>Freehand Pencil / Pen</span>
                  </div>
                  {toolMode === 'draw' && <span className="w-2 h-2 rounded-full bg-cyan-400" />}
                </button>

                <button
                  onClick={() => {
                    handleToolSelect('highlight');
                    setIsAnnotateDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs font-semibold rounded-xl transition ${
                    toolMode === 'highlight' ? 'bg-amber-500/20 text-yellow-300 font-bold' : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Highlighter className="w-4 h-4 text-yellow-400" />
                    <span>Highlight Text & Passages</span>
                  </div>
                  {toolMode === 'highlight' && <span className="w-2 h-2 rounded-full bg-yellow-400" />}
                </button>

                <button
                  onClick={() => {
                    handleToolSelect('eraser');
                    setIsAnnotateDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs font-semibold rounded-xl transition ${
                    toolMode === 'eraser' ? 'bg-amber-500/20 text-amber-300 font-bold' : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Eraser className="w-4 h-4 text-amber-400" />
                    <span>Eraser / Whiteout Brush</span>
                  </div>
                  {toolMode === 'eraser' && <span className="w-2 h-2 rounded-full bg-amber-400" />}
                </button>

                <button
                  onClick={() => {
                    handleToolSelect('strikeout');
                    setIsAnnotateDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs font-semibold rounded-xl transition ${
                    toolMode === 'strikeout' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Strikethrough className="w-4 h-4 text-rose-400" />
                    <span>Cross Out (Strikeout)</span>
                  </div>
                  {toolMode === 'strikeout' && <span className="w-2 h-2 rounded-full bg-cyan-400" />}
                </button>

                <button
                  onClick={() => {
                    handleToolSelect('checkmark');
                    setIsAnnotateDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs font-semibold rounded-xl transition ${
                    toolMode === 'checkmark' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <CheckSquare className="w-4 h-4 text-emerald-400" />
                    <span>Stamp Checkmark (✓)</span>
                  </div>
                  {toolMode === 'checkmark' && <span className="w-2 h-2 rounded-full bg-cyan-400" />}
                </button>

                <button
                  onClick={() => {
                    handleToolSelect('crossmark');
                    setIsAnnotateDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs font-semibold rounded-xl transition ${
                    toolMode === 'crossmark' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <XSquare className="w-4 h-4 text-rose-400" />
                    <span>Stamp Crossmark (✕)</span>
                  </div>
                  {toolMode === 'crossmark' && <span className="w-2 h-2 rounded-full bg-cyan-400" />}
                </button>

                {/* Vector Shapes Section */}
                <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800 space-y-1.5 my-1">
                  <div className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">Vector Shapes</div>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      onClick={() => {
                        setToolMode('line');
                        setIsAnnotateDropdownOpen(false);
                      }}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold flex flex-col items-center justify-center space-y-0.5 transition ${
                        toolMode === 'line' ? 'bg-blue-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                      title="Draw Line"
                    >
                      <Minus className="w-3.5 h-3.5" />
                      <span className="text-[9px]">Line</span>
                    </button>

                    <button
                      onClick={() => {
                        setToolMode('rectangle');
                        setIsAnnotateDropdownOpen(false);
                      }}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold flex flex-col items-center justify-center space-y-0.5 transition ${
                        toolMode === 'rectangle' ? 'bg-blue-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                      title="Draw Rectangle"
                    >
                      <Square className="w-3.5 h-3.5" />
                      <span className="text-[9px]">Rect</span>
                    </button>

                    <button
                      onClick={() => {
                        setToolMode('oval');
                        setIsAnnotateDropdownOpen(false);
                      }}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold flex flex-col items-center justify-center space-y-0.5 transition ${
                        toolMode === 'oval' ? 'bg-blue-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                      title="Draw Oval / Ellipse"
                    >
                      <Circle className="w-3.5 h-3.5" />
                      <span className="text-[9px]">Oval</span>
                    </button>
                  </div>

                  {/* Shape Controls: Stroke & Fill */}
                  <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-slate-800 gap-1.5 px-0.5">
                    <div className="flex items-center space-x-1 shrink-0">
                      <span className="text-slate-400 font-medium">Stroke:</span>
                      <input
                        type="color"
                        value={shapeStrokeColor || '#3b82f6'}
                        onChange={(e) => setShapeStrokeColor && setShapeStrokeColor(e.target.value)}
                        className="w-4 h-4 rounded cursor-pointer border-0 p-0 bg-transparent shrink-0"
                        title="Stroke Color"
                      />
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      <span className="text-slate-400 font-medium">Fill:</span>
                      <select
                        value={shapeFillColor || 'transparent'}
                        onChange={(e) => setShapeFillColor && setShapeFillColor(e.target.value)}
                        className="bg-slate-950 text-slate-200 text-[9px] border border-slate-700 rounded px-1 py-0.5 font-bold cursor-pointer hover:border-slate-500 transition"
                      >
                        <option value="transparent">None</option>
                        <option value="#3b82f6">Blue</option>
                        <option value="#ef4444">Red</option>
                        <option value="#10b981">Green</option>
                        <option value="#facc15">Yellow</option>
                        <option value="#ffffff">White</option>
                        <option value="#000000">Black</option>
                      </select>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      <span className="text-slate-400 font-medium">Width:</span>
                      <select
                        value={shapeStrokeWidth || 2}
                        onChange={(e) => setShapeStrokeWidth && setShapeStrokeWidth(Number(e.target.value))}
                        className="bg-slate-950 text-slate-200 text-[9px] border border-slate-700 rounded px-1 py-0.5 font-bold cursor-pointer hover:border-slate-500 transition"
                      >
                        <option value={1}>1px</option>
                        <option value={2}>2px</option>
                        <option value={4}>4px</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>,
              document.body
            )}
          </div>

          {/* Sign Dropdown Button */}
          <div className="relative shrink-0" ref={dropdownRef}>
            <button
              onClick={() => toggleDropdown('sign', dropdownRef, 224)}
              title="Signature Options & Saved Signatures"
              className={`flex items-center space-x-1.5 px-2 py-1 rounded-lg text-xs font-semibold transition-all ${
                toolMode === 'sign' || (isSignDropdownOpen && popoverPos.name === 'sign')
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md ring-1 ring-cyan-400/40'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-sky-400 to-blue-600 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                <PenTool className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />
              </span>
              <span>Sign</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {/* Dropdown Popover */}
            {isSignDropdownOpen && popoverPos.name === 'sign' && createPortal(
              <div
                data-popover="true"
                style={{
                  position: 'fixed',
                  left: `${popoverPos.left}px`,
                  top: `${popoverPos.top}px`,
                  zIndex: 999999,
                }}
                className="w-64 max-w-[calc(100vw-16px)] max-h-[85vh] overflow-y-auto bg-slate-950 border border-slate-700/80 rounded-2xl shadow-2xl p-2.5 flex flex-col space-y-2 opacity-100 ring-1 ring-cyan-500/30 text-slate-100 touch-manipulation"
              >
                <button
                  onClick={() => {
                    setIsSignDropdownOpen(false);
                    onOpenSignatureModal('draw');
                  }}
                  className="w-full flex items-center space-x-3 p-2.5 text-left rounded-xl bg-slate-900/90 hover:bg-slate-850 border border-slate-800 hover:border-cyan-500/40 transition group shadow-sm"
                >
                  <span className="w-8 h-8 rounded-lg bg-gradient-to-b from-cyan-400 to-blue-600 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_2px_4px_rgba(0,0,0,0.4)] group-hover:scale-105 transition shrink-0">
                    <PenTool className="w-4 h-4 text-white drop-shadow-sm" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white group-hover:text-cyan-300 transition">Draw Signature</div>
                    <div className="text-[10px] text-slate-400 truncate">Handwrite with pen, mouse, or stylus</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setIsSignDropdownOpen(false);
                    onOpenSignatureModal('type');
                  }}
                  className="w-full flex items-center space-x-3 p-2.5 text-left rounded-xl bg-slate-900/90 hover:bg-slate-850 border border-slate-800 hover:border-emerald-500/40 transition group shadow-sm"
                >
                  <span className="w-8 h-8 rounded-lg bg-gradient-to-b from-emerald-400 to-teal-600 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_2px_4px_rgba(0,0,0,0.4)] group-hover:scale-105 transition shrink-0">
                    <Type className="w-4 h-4 text-white drop-shadow-sm stroke-[2.5]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white group-hover:text-emerald-300 transition">Type Signature</div>
                    <div className="text-[10px] text-slate-400 truncate">Choose executive cursive fonts</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setIsSignDropdownOpen(false);
                    if (!isProActive) {
                      if (onOpenCheckout) onOpenCheckout();
                      return;
                    }
                    onOpenSignatureModal('upload');
                  }}
                  className="w-full flex items-center space-x-3 p-2.5 text-left rounded-xl bg-slate-900/90 hover:bg-slate-850 border border-slate-800 hover:border-purple-500/40 transition group shadow-sm"
                >
                  <span className="w-8 h-8 rounded-lg bg-gradient-to-b from-purple-400 to-indigo-600 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_2px_4px_rgba(0,0,0,0.4)] group-hover:scale-105 transition shrink-0">
                    <Upload className="w-4 h-4 text-white drop-shadow-sm" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white group-hover:text-purple-300 transition">Upload Stamp / Seal</span>
                      <span className="text-[9px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/15 px-1.5 py-0.5 rounded border border-amber-500/30">PRO</span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">Import PNG signature or seal</div>
                  </div>
                </button>

                {onOpenISASign && (
                  <div className="pt-2 border-t border-slate-800 space-y-1.5">
                    <button
                      onClick={() => {
                        setIsSignDropdownOpen(false);
                        onOpenISASign('send');
                      }}
                      className="w-full flex items-center space-x-3 p-2.5 text-left rounded-xl bg-gradient-to-r from-cyan-950/70 to-emerald-950/50 hover:from-cyan-900/80 hover:to-emerald-900/60 border border-cyan-500/40 transition group shadow-sm"
                    >
                      <span className="w-8 h-8 rounded-lg bg-gradient-to-b from-cyan-400 to-emerald-600 flex items-center justify-center shadow-sm group-hover:scale-105 transition shrink-0">
                        <Send className="w-4 h-4 text-white drop-shadow-sm" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold text-cyan-200 group-hover:text-white transition">ISA Sign™ — Send &amp; Seal</span>
                          <span
                            title="ISA Sign™ Tamper-Proof Sealed: Send contracts for eSignature with automated emails and cryptographically lock the final PDF locally so Adobe Acrobat and ISA Verify detect any post-signing edits."
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-black text-emerald-300 bg-emerald-500/20 border border-emerald-500/40 cursor-help shrink-0"
                          >
                            ?
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-300 truncate">Auto-Email · Tamper-Proof Sealed</div>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        setIsSignDropdownOpen(false);
                        onOpenISASign('verify');
                      }}
                      className="w-full flex items-center space-x-3 p-2 text-left rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/40 transition group"
                    >
                      <span className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-200 group-hover:text-emerald-300 transition">Verify Tamper-Proof Seal</div>
                        <div className="text-[10px] text-slate-400 truncate">Confirm zero post-signing edits</div>
                      </div>
                    </button>
                  </div>
                )}

                {/* Saved Signatures Section */}
                <div className="pt-2 border-t border-slate-800">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1.5">
                    Saved Signatures ({savedSigs.length})
                  </p>

                  {savedSigs.length === 0 ? (
                    <p className="text-xs text-slate-500 px-1 py-1 italic">
                      No saved signatures yet. Create one with "Save for future reuse" checked.
                    </p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
                      {savedSigs.map((sig) => (
                        <div
                          key={sig.id}
                          onClick={() => handlePickSavedSig(sig.dataUrl)}
                          className="group relative flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-500/40 shadow-sm cursor-pointer transition"
                        >
                          <div className="h-8 w-24 bg-white/95 rounded-lg flex items-center justify-center p-1 overflow-hidden shadow-inner shrink-0">
                            <img src={sig.dataUrl} alt="Saved Sig" className="max-h-full max-w-full object-contain filter invert" />
                          </div>
                          <div className="min-w-0 flex-1 px-2.5">
                            <div className="text-xs font-semibold text-slate-200 group-hover:text-cyan-300 truncate">Saved Signature</div>
                            <div className="text-[9px] text-slate-400">Click to place on page</div>
                          </div>
                          <button
                            onClick={(e) => handleDeleteSavedSig(e, sig.id)}
                            className="p-1 text-slate-500 hover:text-rose-400 hover:bg-slate-800 rounded-lg opacity-0 group-hover:opacity-100 transition shrink-0"
                            title="Delete Saved Signature"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>,
              document.body
            )}
          </div>

          {/* Security Dropdown Button */}
          <div className="relative shrink-0" ref={securityDropdownRef}>
            <button
              onClick={() => toggleDropdown('security', securityDropdownRef, 288)}
              title="Protect PDF (AES-256 Password) & Unlock PDF (Remove Password)"
              className={`flex items-center space-x-1.5 px-2 py-1 rounded-lg text-xs font-semibold transition-all ${
                isSecurityDropdownOpen && popoverPos.name === 'security'
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md ring-1 ring-cyan-400/40'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-amber-400 to-amber-600 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-950 drop-shadow-sm stroke-[2.5]" />
              </span>
              <span>Security</span>
              {!isProActive && <Crown className="w-3 h-3 text-amber-400 shrink-0 ml-0.5" />}
              <ChevronDown className="w-3 h-3 text-slate-400 ml-0.5" />
            </button>

            {/* Security Dropdown Popover */}
            {isSecurityDropdownOpen && popoverPos.name === 'security' && createPortal(
              <div
                data-popover="true"
                style={{
                  position: 'fixed',
                  left: `${popoverPos.left}px`,
                  top: `${popoverPos.top}px`,
                  zIndex: 999999,
                }}
                className="w-72 max-w-[calc(100vw-16px)] max-h-[85vh] overflow-y-auto bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-2.5 flex flex-col space-y-2 opacity-100 ring-1 ring-cyan-500/30 text-slate-100 animate-fadeIn touch-manipulation"
              >
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-1 mb-1 flex items-center justify-between">
                  <span>PDF Security & Encryption</span>
                </div>

                {/* Protect PDF (Add Password) - Pro Gated */}
                <button
                  onClick={() => {
                    setIsSecurityDropdownOpen(false);
                    if (!isProActive) {
                      if (onOpenCheckout) onOpenCheckout();
                    } else {
                      if (onOpenPasswordModal) onOpenPasswordModal('protect');
                    }
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left text-xs font-semibold rounded-xl text-slate-200 hover:bg-slate-800 transition group gap-3"
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <Lock className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-white truncate">Protect PDF</div>
                      <div className="text-[10px] text-slate-400 truncate">AES-256 password & permissions</div>
                    </div>
                  </div>
                  {!isProActive ? (
                    <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-full shadow shrink-0 flex items-center space-x-1">
                      <Crown className="w-2.5 h-2.5 text-amber-300" />
                      <span>PRO</span>
                    </span>
                  ) : (
                    <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-cyan-500/10 text-cyan-400 rounded-full border border-cyan-500/30 shrink-0">
                      AES-256
                    </span>
                  )}
                </button>

                {/* Unlock PDF (Remove Password) */}
                <button
                  onClick={() => {
                    setIsSecurityDropdownOpen(false);
                    if (onOpenPasswordModal) onOpenPasswordModal('unlock');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left text-xs font-semibold rounded-xl text-slate-200 hover:bg-slate-800 transition group gap-3"
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <Unlock className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-white truncate">Unlock PDF</div>
                      <div className="text-[10px] text-slate-400 truncate">Remove password & decrypt PDF</div>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/30 shrink-0">Free</span>
                </button>
              </div>,
              document.body
            )}
          </div>

          {/* Expanded Feature Modules Dropdown */}
          <div className="relative shrink-0" ref={moreToolsRef}>
            <button
              onClick={() => toggleDropdown('tools', moreToolsRef, 280)}
              title="More Feature Modules (Add Image, Camera Scan, Compress, Watermark, Split, Templates)"
              className={`flex items-center space-x-1.5 px-2 py-1 rounded-lg text-xs font-semibold transition-all ${
                isMoreToolsOpen && popoverPos.name === 'tools'
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md ring-1 ring-cyan-400/40'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-teal-500 to-emerald-700 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                <Sparkles className="w-3 h-3 text-white drop-shadow-sm" />
              </span>
              <span>Tools</span>
              <ChevronDown className="w-3 h-3 text-slate-400 ml-0.5" />
            </button>

            {/* Feature Modules Popover */}
            {isMoreToolsOpen && popoverPos.name === 'tools' && createPortal(
              <div
                data-popover="true"
                style={{
                  position: 'fixed',
                  left: `${popoverPos.left}px`,
                  top: `${popoverPos.top}px`,
                  zIndex: 999999,
                }}
                className="w-72 max-w-[calc(100vw-24px)] max-h-[85vh] overflow-y-auto bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-2.5 flex flex-col space-y-1 opacity-100 ring-1 ring-cyan-500/30 text-slate-100 animate-fadeIn touch-manipulation"
              >
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800/80 pb-1.5 mb-1 flex items-center justify-between">
                  <span>Feature Modules</span>
                  <span className="text-[9px] font-bold text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/20">PDF Suite Tools</span>
                </div>

                {/* 1. Add Image to PDF */}
                <button
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    imageFileInputRef.current?.click();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-xl text-slate-200 hover:bg-slate-800/80 transition group gap-2.5"
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <ImageIcon className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition shrink-0 self-center" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">Add Image to PDF</div>
                      <div className="text-[10px] text-slate-400 leading-tight truncate mt-0.5">Insert JPG, PNG, or logo directly onto document</div>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/30 shrink-0 self-center">Image</span>
                </button>

                {/* 2. Scan Document via Camera */}
                <button
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    if (onOpenScanModal) onOpenScanModal();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-xl text-slate-200 hover:bg-slate-800/80 transition group gap-2.5"
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <Camera className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition shrink-0 self-center" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">Scan Document (Camera)</div>
                      <div className="text-[10px] text-slate-400 leading-tight truncate mt-0.5">Snap & convert paper to PDF</div>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-cyan-500/10 text-cyan-400 rounded-full border border-cyan-500/30 shrink-0 self-center">Scanner</span>
                </button>

                {/* Compress PDF */}
                <button
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    if (onOpenCompressModal) onOpenCompressModal();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-xl text-slate-200 hover:bg-slate-800/80 transition group gap-2.5"
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <Zap className="w-4 h-4 text-amber-400 group-hover:scale-110 transition shrink-0 self-center" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">Compress PDF</div>
                      <div className="text-[10px] text-slate-400 leading-tight truncate mt-0.5">Reduce file size (Medium, High, Lossless)</div>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-amber-500/10 text-amber-400 rounded-full border border-amber-500/30 shrink-0 self-center">Size</span>
                </button>

                {/* Offline OCR (Searchable PDF) */}
                <button
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    if (onOpenOcrModal) onOpenOcrModal();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-xl text-slate-200 hover:bg-slate-800/80 transition group gap-2.5"
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <ScanText className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition shrink-0 self-center" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">Offline OCR (Searchable PDF)</div>
                      <div className="text-[10px] text-slate-400 leading-tight truncate mt-0.5">Embed selectable text layer locally</div>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/30 shrink-0 self-center">Offline</span>
                </button>

                {/* 1. Request E-Signature (Hidden in Enterprise Offline Air-Gapped Build) */}
                {onOpenISASign && (
                <button
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    onOpenISASign('send');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-xl text-slate-200 hover:bg-slate-800/80 transition group gap-2.5"
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <FileCheck className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition shrink-0 self-center" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">Request E-Signature</div>
                      <div className="text-[10px] text-slate-400 leading-tight truncate mt-0.5">Send contract for digital sign-off</div>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/30 shrink-0 self-center">ISA Sign</span>
                </button>
                )}

                {/* 2. Split & Extract Pages */}
                <button
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    onOpenPageManager();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-xl text-slate-200 hover:bg-slate-800/80 transition group gap-2.5"
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <Scissors className="w-4 h-4 text-purple-400 group-hover:scale-110 transition shrink-0 self-center" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">Split & Extract Pages</div>
                      <div className="text-[10px] text-slate-400 leading-tight truncate mt-0.5">Extract ranges into new PDFs</div>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-purple-500/10 text-purple-400 rounded-full border border-purple-500/30 shrink-0 self-center">Active</span>
                </button>

                {/* 3. Template Library */}
                <button
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    onOpenCreateModal();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-xl text-slate-200 hover:bg-slate-800/80 transition group gap-2.5"
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <BookOpen className="w-4 h-4 text-amber-400 group-hover:scale-110 transition shrink-0 self-center" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">Template Library</div>
                      <div className="text-[10px] text-slate-400 leading-tight truncate mt-0.5">NDAs, Invoices, Contracts</div>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-amber-500/10 text-amber-400 rounded-full border border-amber-500/30 shrink-0 self-center">Templates</span>
                </button>

                {/* 4. Apply Watermark / Dynamic Stamps */}
                <button
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    if (!isProActive) {
                      if (onOpenCheckout) onOpenCheckout();
                      return;
                    }
                    if (onOpenWatermarkModal) onOpenWatermarkModal();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-xl text-slate-200 hover:bg-slate-800/80 transition group gap-2.5"
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <Award className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition shrink-0 self-center" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">Apply Watermark & Stamps</div>
                      <div className="text-[10px] text-slate-400 leading-tight truncate mt-0.5">CONFIDENTIAL, APPROVED stamps</div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1 shrink-0 self-center">
                    {!isProActive && (
                      <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 bg-purple-500/20 text-purple-300 rounded-full border border-purple-500/40 flex items-center space-x-0.5">
                        <Crown className="w-2.5 h-2.5 text-amber-300" />
                        <span>PRO</span>
                      </span>
                    )}
                    <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/30">Watermark</span>
                  </div>
                </button>
              </div>,
              document.body
            )}
          </div>

          {/* Mobile-Only Action Buttons in Row 2 */}
          <button
            onClick={() => onRotatePage && onRotatePage(currentPage - 1)}
            title="Rotate Current Page 90° Clockwise"
            className="lg:hidden flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-all shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Rotate</span>
          </button>

          <button
            onClick={onOpenPageManager}
            title="Manage, Split & Reorder Pages"
            className="lg:hidden flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-all shrink-0"
          >
            <Grid className="w-3.5 h-3.5 text-purple-400" />
            <span>Pages</span>
          </button>

          <button
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo Action (Ctrl+Z)"
            className="lg:hidden flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition disabled:opacity-30 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Undo</span>
          </button>

          <button
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo Action (Ctrl+Y)"
            className="lg:hidden flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition disabled:opacity-30 shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Redo</span>
          </button>

          <button
            onClick={onPrintPDF}
            disabled={isPrinting}
            title="Print Document"
            className="lg:hidden flex items-center space-x-1 px-2.5 py-1.5 bg-slate-800 text-indigo-300 text-xs font-bold rounded-lg border border-slate-700 transition active:scale-95 disabled:opacity-50 shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-indigo-400" />
            <span>{isPrinting ? '...' : 'Print'}</span>
          </button>

          <button
            onClick={onExportPDF}
            disabled={isExporting}
            title="Export PDF"
            className="lg:hidden flex items-center space-x-1 px-2.5 py-1.5 bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-xs font-bold rounded-lg shadow-md border border-cyan-400/30 transition active:scale-95 disabled:opacity-50 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? '...' : 'Export'}</span>
          </button>
          </div>
        </div>
        </div>
      )}

      {/* Right Header Action Buttons: Rotate, Pages, Undo/Redo, Theme, Print & Export PDF */}
      {hasDocument && (
        <div className="hidden lg:flex items-center space-x-1 shrink-0 ml-auto z-20 pl-1">
          {/* Rotate Current Page */}
          <button
            onClick={() => {
              if (onRotatePage) {
                onRotatePage(currentPage - 1);
              }
            }}
            title="Rotate Current Page 90° Clockwise"
            className="flex items-center space-x-1 p-1 xl:px-2 xl:py-1 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-700/60 transition-all shrink-0"
          >
            <span className="w-5 h-5 rounded-md bg-gradient-to-b from-slate-700 to-slate-800 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
              <RotateCw className="w-3 h-3 text-cyan-400 drop-shadow-sm" />
            </span>
            <span className="hidden 2xl:inline">Rotate</span>
          </button>

          {/* Manage Pages / Reorder */}
          <button
            onClick={onOpenPageManager}
            title="Manage, Split & Reorder Pages"
            className="flex items-center space-x-1 p-1 xl:px-2 xl:py-1 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-700/60 transition-all shrink-0"
          >
            <span className="w-5 h-5 rounded-md bg-gradient-to-b from-blue-600 to-indigo-700 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
              <Grid className="w-3 h-3 text-white drop-shadow-sm" />
            </span>
            <span className="hidden 2xl:inline">Pages</span>
          </button>

          {/* Undo & Redo Controls */}
          <div className="hidden xl:flex items-center space-x-0.5 border-l border-slate-800 pl-1 shrink-0">
            <button
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo Action (Ctrl+Z)"
              className="flex items-center p-1 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition disabled:opacity-30 disabled:hover:bg-transparent shrink-0"
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-slate-700 to-slate-800 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                <RotateCcw className="w-3 h-3 text-cyan-400 drop-shadow-sm" />
              </span>
            </button>
            <button
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo Action (Ctrl+Y / Ctrl+Shift+Z)"
              className="flex items-center p-1 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition disabled:opacity-30 disabled:hover:bg-transparent shrink-0"
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-slate-700 to-slate-800 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                <RotateCw className="w-3 h-3 text-cyan-400 drop-shadow-sm" />
              </span>
            </button>
          </div>

          {/* Theme Switcher Button */}
          {onOpenThemeModal && (
            <button
              onClick={onOpenThemeModal}
              title="Switch Themes & Visual Appearance"
              className="flex items-center space-x-1 p-1 xl:px-2 xl:py-1 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-700/60 transition-all shrink-0"
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-teal-500 to-emerald-700 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                <Palette className="w-3 h-3 text-white drop-shadow-sm" />
              </span>
              <span className="hidden xl:inline">Theme</span>
            </button>
          )}

          {/* Right-Side Action Group: Print & Export PDF */}
          <div className="flex items-center space-x-1 border-l border-slate-800 pl-1 shrink-0">
            <button
              onClick={onPrintPDF}
              disabled={isPrinting}
              title="Print Document or Open Print Preview (Ctrl+P)"
              className="hidden xl:flex items-center space-x-1 p-1 xl:px-2 xl:py-1 bg-slate-800/80 hover:bg-slate-700/80 text-indigo-300 hover:text-white text-xs font-bold rounded-lg border border-slate-700/60 transition active:scale-95 disabled:opacity-50 shrink-0 shadow-sm"
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-indigo-500 to-blue-700 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                <Printer className="w-3 h-3 text-white drop-shadow-sm" />
              </span>
              <span className="hidden 2xl:inline">{isPrinting ? '...' : 'Print'}</span>
            </button>

            <button
              onClick={onExportPDF}
              disabled={isExporting}
              title="Export & Download PDF File"
              className="flex items-center space-x-1 px-2.5 py-1 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold rounded-lg shadow-md border border-cyan-400/30 transition active:scale-95 disabled:opacity-50 shrink-0"
            >
              <span className="w-5 h-5 rounded-md bg-gradient-to-b from-cyan-300 to-blue-600 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0">
                <Download className="w-3 h-3 text-white drop-shadow-sm stroke-[2.5]" />
              </span>
              <span>{isExporting ? '...' : 'Export'}</span>
            </button>

            {/* Desktop & Web Pro License Status & Key Redemption */}
            {onOpenCheckout && (
              <button
                type="button"
                onClick={onOpenCheckout}
                className={`inline-flex items-center space-x-1 px-2 py-1 rounded-lg text-xs font-bold transition shadow-sm shrink-0 border ${
                  isProActive
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/35 hover:bg-amber-500/25'
                    : 'bg-gradient-to-r from-amber-500/20 to-cyan-500/20 text-white border-cyan-500/40 hover:border-cyan-400'
                }`}
                title={isProActive ? "Lifetime / Pro License Active" : "Click to enter License Key or Upgrade"}
              >
                <span className={`w-5 h-5 rounded-md flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_1.5px_3px_rgba(0,0,0,0.35)] shrink-0 ${
                  isProActive ? 'bg-gradient-to-b from-amber-400 to-amber-600' : 'bg-gradient-to-b from-cyan-500 to-blue-600'
                }`}>
                  {isProActive ? (
                    <Crown className="w-3 h-3 text-slate-950 stroke-[2.5]" />
                  ) : (
                    <Key className="w-3 h-3 text-white stroke-[2.5]" />
                  )}
                </span>
                <span>{isProActive ? "Pro Active" : (isElectron ? "License" : "Upgrade")}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
