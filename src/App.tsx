import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { CheckCircle2, Zap, Save, Download, Sparkles, X, Lock, Unlock, Eye, EyeOff } from 'lucide-react';
import { HeaderToolbar } from './components/HeaderToolbar';
import { Sidebar } from './components/Sidebar';
import { ThemePreset, getActiveTheme } from './utils/themeManager';
import { LandingPage } from './pages/LandingPage';
import { MobileHomeDashboard } from './components/MobileHomeDashboard';
import { isNativeOrMobilePreview } from './utils/mobileFreeSign';
import { createSamplePDF } from './utils/samplePdf';
import { createBlankPDF, CreatePDFOptions } from './utils/blankPdf';
import { saveSignatureToStorage } from './utils/savedSignatures';
import { addRecentFile, RecentFileItem } from './utils/recentFiles';
import { trackEvent } from './utils/analytics';
import { downloadFile, printPdfBlob, saveToPhoneStorage, shareToOtherApps } from './utils/mobileFileDownload';
import { WatermarkOptions } from './components/WatermarkModal';
import { ExportFormatType } from './components/PremiumExportModal';
import { ExportSaveModal } from './components/ExportSaveModal';
import { checkAndConsumeMonthlyQuota, canUseMonthlyQuotaFeature, FREE_MONTHLY_DOC_LIMIT } from './utils/monthlyUsageLimit';
import { isNativeMobileApp, isIOSPlatform } from './utils/platform';
import { scheduleWelcomeNotificationOnce, cancelWelcomeNotification } from './utils/welcomeNotification';
import { IS_ENTERPRISE_OFFLINE, IS_IOS_APPSTORE } from './config/runtimeConfig';
import { zeroizeBuffer } from './services/securityService';
import { EnterpriseLicenseGate } from './components/EnterpriseLicenseGate';

// Resilient lazy loader: automatically recovers once if a live deploy replaced chunk hashes
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return React.lazy(async () => {
    try {
      return await factory();
    } catch (err: any) {
      const msg = String(err?.message || err || '');
      const isChunkError =
        msg.includes('Failed to fetch dynamically imported module') ||
        msg.includes('Importing a module script failed') ||
        msg.includes('Loading chunk');
      if (isChunkError && typeof window !== 'undefined') {
        const key = 'isa_chunk_reload_at';
        const last = Number(sessionStorage.getItem(key) || '0');
        if (Date.now() - last > 10000) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
          return new Promise<{ default: T }>(() => {});
        }
      }
      throw err;
    }
  });
}

// Code-split heavy editor modals and canvas viewer so LandingPage loads instantly in < 5ms
const PDFCanvasViewer = lazyWithRetry(() => import('./components/PDFCanvasViewer').then(m => ({ default: m.PDFCanvasViewer })));
const SignatureModal = lazyWithRetry(() => import('./components/SignatureModal').then(m => ({ default: m.SignatureModal })));
const PageManagerModal = lazyWithRetry(() => import('./components/PageManagerModal').then(m => ({ default: m.PageManagerModal })));
const CreatePDFModal = lazyWithRetry(() => import('./components/CreatePDFModal').then(m => ({ default: m.CreatePDFModal })));
const MergePDFModal = lazyWithRetry(() => import('./components/MergePDFModal').then(m => ({ default: m.MergePDFModal })));
const SaveMultiplePDFsModal = lazyWithRetry(() => import('./components/SaveMultiplePDFsModal').then(m => ({ default: m.SaveMultiplePDFsModal })));
const WatermarkModal = lazyWithRetry(() => import('./components/WatermarkModal').then(m => ({ default: m.WatermarkModal })));
const PremiumExportModal = lazyWithRetry(() => import('./components/PremiumExportModal').then(m => ({ default: m.PremiumExportModal })));
const ThemeModal = lazyWithRetry(() => import('./components/ThemeModal').then(m => ({ default: m.ThemeModal })));
const UserGuideModal = lazyWithRetry(() => import('./components/UserGuideModal').then(m => ({ default: m.UserGuideModal })));
const CheckoutPaywallModal = IS_ENTERPRISE_OFFLINE
  ? null
  : IS_IOS_APPSTORE
    ? lazyWithRetry(() => import('./components/IOSStoreKitPaywallModal').then(m => ({ default: m.IOSStoreKitPaywallModal })))
    : lazyWithRetry(() => import('./components/HelcimCheckoutModal').then(m => ({ default: m.HelcimCheckoutModal })));
import { PasswordModal } from './components/PasswordModal';
import { CompressModal } from './components/CompressModal';
import { ScanModal } from './components/ScanModal';
const OfflineOcrModal = lazyWithRetry(() => import('./components/OfflineOcrModal').then(m => ({ default: m.OfflineOcrModal })));
import { ISA_VERIFIED_USER_KEY, readVerifiedWebUser, syncProStatusToServer } from './components/EmailVerifySignUpModal';
import { FirstTimeSignatureModal } from './components/FirstTimeSignatureModal';
import { MobileISASignOnboardingModal } from './components/MobileISASignOnboardingModal';
import { QuotaNoticeModal } from './components/QuotaNoticeModal';
import {
  LimitedTimeOfferBanner,
  PaywallDismissFeedbackPoll,
  hasAnsweredPaywallPoll,
} from './components/LimitedTimeOfferBanner';
const AppDownloadModal = IS_ENTERPRISE_OFFLINE
  ? null
  : lazyWithRetry(() => import('./components/AppDownloadModal').then(m => ({ default: m.AppDownloadModal })));
const ReviewModal = IS_ENTERPRISE_OFFLINE
  ? null
  : lazyWithRetry(() => import('./components/ReviewModal').then(m => ({ default: m.ReviewModal })));
const PrintPreviewModal = lazyWithRetry(() => import('./components/PrintPreviewModal').then(m => ({ default: m.PrintPreviewModal })));
const ISASignModal = IS_ENTERPRISE_OFFLINE
  ? null
  : lazyWithRetry(() => import('./components/ISASignModal').then(m => ({ default: m.ISASignModal })));
const ISASignStudio = IS_ENTERPRISE_OFFLINE
  ? null
  : lazyWithRetry(() => import('./components/ISASignStudio').then(m => ({ default: m.ISASignStudio })));
const ISASignLandingPage = IS_ENTERPRISE_OFFLINE
  ? null
  : lazyWithRetry(() => import('./pages/ISASignLandingPage').then(m => ({ default: m.ISASignLandingPage })));
const ISASignRecipientView = IS_ENTERPRISE_OFFLINE
  ? null
  : lazyWithRetry(() => import('./components/ISASignRecipientView').then(m => ({ default: m.ISASignRecipientView })));
import { parseSigningHash } from './lib/crypto/isaEnvelopeCrypto';
import './types/electron.d';
import {
  PDFDocumentState,
  ToolMode,
  TextAnnotation,
  SignatureAnnotation,
  StampAnnotation,
  ShapeAnnotation,
  ImageStampAnnotation,
  StrikeoutAnnotation,
  FreehandDrawing,
  PageInfo,
} from './types/pdf';

const IS_ELECTRON = Boolean(window.electronAPI?.isElectron);

// Safely polyfill window.prompt in Electron / Chromium so prompt() never throws "Error: prompt() is not supported."
if (typeof window !== 'undefined') {
  try {
    (window as any).prompt = (_msg?: string, _default?: string) => _default || null;
  } catch (e) {}
}

const EMPTY_STATE: PDFDocumentState = {
  fileName: '',
  fileBytes: null,
  numPages: 0,
  pages: [],
  pageRotations: {},
  deletedPages: new Set<number>(),
  pageOrder: [],
  textAnnotations: [],
  signatures: [],
  stamps: [],
  shapes: [],
  imageStamps: [],
  strikeouts: [],
  drawings: [],
  formFields: [],
};

export const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<'landing' | 'editor'>(() => {
    try {
      if (typeof window === 'undefined') return 'landing';
      const isFileProtocol = window.location.protocol === 'file:';
      const isElectronEnv = ((window as any).electronAPI !== undefined || isFileProtocol);
      const urlParams = new URLSearchParams(window.location.search);
      const hasEditorQuery = urlParams.get('editor') === 'true' || 
                             urlParams.has('pdfUrl') || 
                             urlParams.has('tool') || 
                             urlParams.has('modal') || 
                             window.location.hash.includes('editor');
      if (isElectronEnv || hasEditorQuery) {
        return 'editor';
      }
    } catch (e) {}
    return 'landing';
  });
  const [docState, setDocState] = useState<PDFDocumentState>(EMPTY_STATE);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1.0);
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => window.innerWidth >= 1024);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState<boolean>(false);
  const [isISASignModalOpen, setIsISASignModalOpen] = useState<boolean>(false);
  const [isISASignStudioOpen, setIsISASignStudioOpen] = useState<boolean>(false);
  const [isaSignStudioTab, setIsaSignStudioTab] = useState<'home' | 'verify'>('home');
  const [isaSignTab, setIsaSignTab] = useState<'send' | 'verify'>('send');
  const [activeSigningRoute, setActiveSigningRoute] = useState<{ envelopeId: string; keyBase64Url: string } | null>(() =>
    parseSigningHash(window.location.hash)
  );
  const [isISASignLandingOpen, setIsISASignLandingOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/isa-sign'
  );
  const [isWatermarkModalOpen, setIsWatermarkModalOpen] = useState<boolean>(false);
  const [isPageManagerOpen, setIsPageManagerOpen] = useState<boolean>(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isMergeModalOpen, setIsMergeModalOpen] = useState<boolean>(false);
  const [isSaveMultipleModalOpen, setIsSaveMultipleModalOpen] = useState<boolean>(false);
  const [isPremiumExportModalOpen, setIsPremiumExportModalOpen] = useState<boolean>(false);
  const [premiumExportFormat, setPremiumExportFormat] = useState<ExportFormatType>('docx');
  const [pendingSignatureDataUrl, setPendingSignatureDataUrl] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isExportingMultiple, setIsExportingMultiple] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);
  const [isUserGuideModalOpen, setIsUserGuideModalOpen] = useState<boolean>(false);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState<boolean>(false);
  const [checkoutPlan, setCheckoutPlan] = useState<'monthly' | 'annual' | 'lifetime'>('annual');
  const [isReviewModalOpen, setIsReviewModalOpen] = useState<boolean>(false);

  const handleOpenCheckout = useCallback((plan?: 'monthly' | 'annual' | 'lifetime') => {
    setCheckoutPlan(plan || 'annual');
    setIsCheckoutModalOpen(true);
  }, []);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState<boolean>(false);
  const [passwordModalMode, setPasswordModalMode] = useState<'protect' | 'unlock'>('protect');
  const [isCompressModalOpen, setIsCompressModalOpen] = useState<boolean>(false);
  const [isOcrModalOpen, setIsOcrModalOpen] = useState<boolean>(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState<boolean>(false);
  const [isAppDownloadModalOpen, setIsAppDownloadModalOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isPrintPreviewModalOpen, setIsPrintPreviewModalOpen] = useState<boolean>(false);
  const [printPreviewPdfBytes, setPrintPreviewPdfBytes] = useState<Uint8Array | null>(null);
  const [isMobileExportDialogOpen, setIsMobileExportDialogOpen] = useState<boolean>(false);
  const [mobileExportData, setMobileExportData] = useState<{
    fileName: string;
    blob: Blob;
    mimeType?: string;
    title?: string;
  } | null>(null);
  const [storageToastMessage, setStorageToastMessage] = useState<string | null>(null);
  const [showFeedbackPrompt, setShowFeedbackPrompt] = useState<boolean>(false);
  const [isProActive, setIsProActive] = useState<boolean>(() => {
    if (IS_ENTERPRISE_OFFLINE) return true;
    try {
      const expRaw = localStorage.getItem('isa_pro_expires_at');
      if (expRaw && Date.now() > Number(expRaw)) {
        localStorage.removeItem('isa_pro_active');
        localStorage.removeItem('isa_pro_expires_at');
        return false;
      }
      return localStorage.getItem('isa_pro_active') === 'true';
    } catch {
      return false;
    }
  });

  const [themePreset, setThemePreset] = useState<ThemePreset>(
    () => (IS_ENTERPRISE_OFFLINE ? 'cyan' : ((localStorage.getItem('isa_theme_preset') as ThemePreset) || 'cyan'))
  );
  const activeTheme = getActiveTheme(themePreset);

  const [showProWelcomeModal, setShowProWelcomeModal] = useState<boolean>(false);
  const [showTrialExpiredModal, setShowTrialExpiredModal] = useState<boolean>(false);
  const [showQuotaNoticeModal, setShowQuotaNoticeModal] = useState<boolean>(false);
  const [showPostActionOfferToast, setShowPostActionOfferToast] = useState<boolean>(false);
  const [showPaywallDismissPoll, setShowPaywallDismissPoll] = useState<boolean>(false);
  const [pendingSigSetupUser, setPendingSigSetupUser] = useState<{ name: string; email: string } | null>(null);
  const [isMobileSignOnboardingOpen, setIsMobileSignOnboardingOpen] = useState<boolean>(false);

  const handleCloseCheckoutModal = useCallback(() => {
    setIsCheckoutModalOpen(false);
    if (!isProActive && !IS_ENTERPRISE_OFFLINE && !hasAnsweredPaywallPoll()) {
      setShowPaywallDismissPoll(true);
    }
  }, [isProActive]);

  // Handle 1-click "Verify your email" link (?isa_verify=<token>) from ISA Sign sign-up email
  useEffect(() => {
    if (IS_ENTERPRISE_OFFLINE || IS_ELECTRON || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const verifyToken = params.get('isa_verify');
    if (!verifyToken) return;

    // Clean the query param from URL immediately
    params.delete('isa_verify');
    const cleanSearch = params.toString();
    const cleanUrl = window.location.pathname + (cleanSearch ? `?${cleanSearch}` : '') + window.location.hash;
    window.history.replaceState(null, '', cleanUrl);

    (async () => {
      try {
        const resp = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'verify_link', token: verifyToken }),
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data?.verified && data?.email) {
          const verifiedUser = {
            name: String(data.name || ''),
            email: String(data.email),
            verified: true,
            verifiedAt: Date.now(),
            sessionToken: typeof data.sessionToken === 'string' ? data.sessionToken : undefined,
            isPro: Boolean(data.isPro),
            plan: typeof data.plan === 'string' ? data.plan : 'free',
          };
          try {
            localStorage.setItem(ISA_VERIFIED_USER_KEY, JSON.stringify(verifiedUser));
            if (data.isPro) {
              localStorage.setItem('isa_pro_active', 'true');
              if (data.expiresAt) {
                localStorage.setItem('isa_pro_expires_at', String(data.expiresAt));
              } else {
                localStorage.removeItem('isa_pro_expires_at');
              }
            }
          } catch {}
          if (data.isPro) {
            setIsProActive(true);
            setShowProWelcomeModal(true);
          } else if (data.mode !== 'signin') {
            setPendingSigSetupUser({ name: verifiedUser.name, email: verifiedUser.email });
          } else {
            setStorageToastMessage(`Signed in as ${verifiedUser.email}`);
            setTimeout(() => setStorageToastMessage(null), 4000);
          }
        }
      } catch {
        // Ignore network errors silently
      }
    })();
  }, []);

  // In-App Password-Protected PDF Handling State (replaces prompt() for desktop & web)
  const [passwordPromptDoc, setPasswordPromptDoc] = useState<{
    data: Uint8Array;
    fileName: string;
    error?: string;
  } | null>(null);
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showPasswordText, setShowPasswordText] = useState<boolean>(false);

  // Smart Review Trigger for first PDF Export/Save/Sign/Scan (never interrupts on render)
  const handleTriggerReview = useCallback((reason: 'render' | 'export') => {
    if (IS_ENTERPRISE_OFFLINE || IS_ELECTRON) return;
    const hasRated = localStorage.getItem('isa_has_rated');
    if (hasRated === 'true') return;

    if (reason === 'render') {
      return;
    } else {
      const currentCount = parseInt(localStorage.getItem('isa_export_count') || '0', 10) + 1;
      localStorage.setItem('isa_export_count', currentCount.toString());
      if (currentCount >= 1) {
        setTimeout(() => {
          setIsReviewModalOpen(true);
        }, 1000);
      }
    }
  }, []);

  const handleTriggerExportReview = useCallback(() => {
    cancelWelcomeNotification().catch(() => {});
    handleTriggerReview('export');
    if (!isProActive && !IS_ENTERPRISE_OFFLINE) {
      setShowPostActionOfferToast(true);
    }
  }, [handleTriggerReview, isProActive]);

  // Schedule a single 4-hour local welcome notification on native Android & iOS (no-op on Web/Desktop)
  useEffect(() => {
    if (!isNativeMobileApp()) return;
    const t = setTimeout(() => {
      scheduleWelcomeNotificationOnce().catch(() => {});
    }, 3500);
    return () => clearTimeout(t);
  }, []);

  // 7-Day Free Trial Expiration Evaluator (Runs on App Load & 8th Day Interruption)
  useEffect(() => {
    if (IS_ENTERPRISE_OFFLINE) return;
    try {
      const isPaid = localStorage.getItem('isa_pro_active') === 'true';
      if (isPaid) return;

      const isTrial = localStorage.getItem('isa_pro_trial_active') === 'true';
      const trialStart = Number(localStorage.getItem('isa_trial_start') || '0');

      if (isTrial && trialStart > 0) {
        const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
        const elapsed = Date.now() - trialStart;
        if (elapsed >= SEVEN_DAYS_MS) {
          // Trial expired on 8th day - Interrupt Pro features & prompt for activation
          localStorage.removeItem('isa_pro_trial_active');
          setIsProActive(false);
          setShowTrialExpiredModal(true);
        } else {
          // Trial still active
          setIsProActive(true);
        }
      }
    } catch (e) {}
  }, []);

  // Web Payment Redirect Listener & Mode Reset (Excluded from Enterprise Offline & iOS App Store Builds)
  useEffect(() => {
    if (IS_ENTERPRISE_OFFLINE || IS_IOS_APPSTORE) return;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const modeVal = urlParams.get('mode') || urlParams.get('reset') || urlParams.get('vip') || urlParams.get('demo');
      
      if (modeVal === 'free' || modeVal === 'reset') {
        localStorage.removeItem('isa_pro_active');
        setIsProActive(false);
        window.history.replaceState({}, document.title, window.location.pathname);
        return;
      }

      if (
        modeVal === 'pro' ||
        modeVal === 'tester' ||
        modeVal === 'family' ||
        modeVal === 'vip' ||
        modeVal === 'demo' ||
        modeVal === 'unlocked' ||
        modeVal === '1' ||
        modeVal === 'true'
      ) {
        localStorage.setItem('isa_pro_active', 'true');
        setIsProActive(true);
        setShowProWelcomeModal(true);
        syncProStatusToServer('Pro');
        window.history.replaceState({}, document.title, window.location.pathname);
        return;
      }

      const paymentVal = urlParams.get('payment');
      const statusVal = urlParams.get('status');
      const helcimStatusVal = urlParams.get('helcim_status');

      const scanVal = urlParams.get('scan');
      if (scanVal === '1') {
        setIsScanModalOpen(true);
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      if (
        paymentVal === 'success' ||
        statusVal === 'success' ||
        helcimStatusVal === 'APPROVED' ||
        helcimStatusVal === 'success'
      ) {
        localStorage.setItem('isa_pro_active', 'true');
        setIsProActive(true);
        setShowProWelcomeModal(true);
        syncProStatusToServer('Pro');
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch (e) {}
  }, []);

  // Text Tool Formatting Defaults (Standard 11pt Document Body Size)
  const [textFontSize, setTextFontSize] = useState<number>(11);
  const [textFontFamily, setTextFontFamily] = useState<string>("'Times New Roman', Times, serif");
  const [textColor, setTextColor] = useState<string>('#000000');
  const [textIsRedact, setTextIsRedact] = useState<boolean>(false);
  const [textIsUnderline, setTextIsUnderline] = useState<boolean>(false);
  const [activeFormFieldName, setActiveFormFieldName] = useState<string | null>(null);

  // Shape Tool Defaults
  const [shapeStrokeColor, setShapeStrokeColor] = useState<string>('#3b82f6');
  const [shapeFillColor, setShapeFillColor] = useState<string>('transparent');
  const [shapeStrokeWidth, setShapeStrokeWidth] = useState<number>(2);

  const handleSetTextFontFamily = (family: string) => {
    setTextFontFamily(family);
    if (activeFormFieldName) {
      setDocState((prev) => ({
        ...prev,
        formFields: prev.formFields.map((f) =>
          f.name === activeFormFieldName || f.fieldName === activeFormFieldName
            ? { ...f, fontFamily: family }
            : f
        ),
      }));
    }
  };

  const handleSetTextColor = (color: string) => {
    setTextColor(color);
    if (activeFormFieldName) {
      setDocState((prev) => ({
        ...prev,
        formFields: prev.formFields.map((f) =>
          f.name === activeFormFieldName || f.fieldName === activeFormFieldName
            ? { ...f, fontColor: color }
            : f
        ),
      }));
    }
  };

  const handleSetTextFontSize = (size: number) => {
    setTextFontSize(size);
    if (activeFormFieldName) {
      setDocState((prev) => ({
        ...prev,
        formFields: prev.formFields.map((f) =>
          f.name === activeFormFieldName || f.fieldName === activeFormFieldName
            ? { ...f, fontSize: size }
            : f
        ),
      }));
    }
  };

  const handleSetTextIsRedact = (isRedact: boolean) => {
    setTextIsRedact(isRedact);
    if (activeFormFieldName) {
      setDocState((prev) => ({
        ...prev,
        formFields: prev.formFields.map((f) =>
          f.name === activeFormFieldName || f.fieldName === activeFormFieldName
            ? { ...f, isRedact }
            : f
        ),
      }));
    }
  };

  const handleFitToWidth = useCallback(() => {
    const screenW = window.innerWidth;
    const isMobile = screenW < 768;
    const isTablet = screenW >= 768 && screenW < 1024;
    const sidebarW = isSidebarOpen && !isMobile ? 256 : 48;
    const availableW = screenW - sidebarW - (isMobile ? 16 : 48);
    const pageW = docState.pages[0]?.width || 612;
    if (pageW > 0 && availableW > 0) {
      const fitScale = Math.floor((availableW / pageW) * 100) / 100;
      setZoom(Math.max(0.35, Math.min(2.5, fitScale)));
    }
  }, [docState.pages, isSidebarOpen]);

  const handleOpenPremiumExportModal = (format: ExportFormatType = 'docx') => {
    setPremiumExportFormat(format);
    setIsPremiumExportModalOpen(true);
  };

  const historyRef = useRef<PDFDocumentState[]>([]);
  const futureRef = useRef<PDFDocumentState[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const cloneDocState = (state: PDFDocumentState): PDFDocumentState => ({
    fileName: state.fileName,
    fileBytes: state.fileBytes,
    numPages: state.numPages,
    pages: state.pages.map((p) => ({ ...p })),
    pageRotations: { ...state.pageRotations },
    deletedPages: new Set(state.deletedPages),
    pageOrder: [...state.pageOrder],
    textAnnotations: state.textAnnotations.map((a) => ({ ...a })),
    signatures: state.signatures.map((s) => ({ ...s })),
    stamps: state.stamps.map((s) => ({ ...s })),
    shapes: state.shapes.map((sh) => ({ ...sh })),
    imageStamps: state.imageStamps.map((img) => ({ ...img })),
    strikeouts: state.strikeouts.map((s) => ({ ...s })),
    drawings: state.drawings.map((d) => ({ ...d, points: d.points.map((pt) => ({ ...pt })) })),
    formFields: state.formFields.map((f) => ({ ...f, rect: { ...f.rect } })),
  });

  const updateHistoryState = () => {
    setCanUndo(historyRef.current.length > 0);
    setCanRedo(futureRef.current.length > 0);
  };

  const pushToHistory = useCallback((previousState: PDFDocumentState) => {
    if (!previousState.fileBytes) return;
    historyRef.current.push(cloneDocState(previousState));
    if (historyRef.current.length > 40) {
      historyRef.current.shift();
    }
    futureRef.current = [];
    updateHistoryState();
  }, []);

  const handleUndo = useCallback(() => {
    if (historyRef.current.length === 0) return;
    const prevRaw = historyRef.current.pop();
    if (!prevRaw) return;
    setDocState((current) => {
      futureRef.current.push(cloneDocState(current));
      return prevRaw;
    });
    updateHistoryState();
  }, []);

  const handleRedo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const nextRaw = futureRef.current.pop();
    if (!nextRaw) return;
    setDocState((current) => {
      historyRef.current.push(cloneDocState(current));
      return nextRaw;
    });
    updateHistoryState();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (e.key.toLowerCase() === 'z') {
          if (e.shiftKey) {
            e.preventDefault();
            handleRedo();
          } else {
            e.preventDefault();
            handleUndo();
          }
        } else if (e.key.toLowerCase() === 'y') {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo]);

  const handleOpenRecentFile = async (fileItem: RecentFileItem) => {
    if (IS_ELECTRON && window.electronAPI?.readFileByPath && fileItem.filePath) {
      try {
        setIsLoading(true);
        const res = await window.electronAPI.readFileByPath(fileItem.filePath);
        if (res.success && res.base64Data) {
          const binaryString = atob(res.base64Data);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          await loadPDFData(bytes, res.fileName || fileItem.name, undefined, res.filePath);
          return;
        } else {
          alert(`Could not open "${fileItem.name}". The file may have been moved or deleted.`);
        }
      } catch (e: any) {
        alert(`Error opening "${fileItem.name}": ${e.message}`);
      } finally {
        setIsLoading(false);
      }
    }
    if (fileItem.dataUrl) {
      const base64Data = fileItem.dataUrl.split(',')[1];
      const binaryString = atob(base64Data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      loadPDFData(bytes, fileItem.name);
    } else {
      if (IS_ELECTRON && window.electronAPI?.showOpenDialog) {
        window.electronAPI.showOpenDialog();
      } else {
        document.getElementById('__pdf-file-input__')?.click();
      }
    }
  };

  const loadPDFData = useCallback(async (data: Uint8Array, fileName: string, initialPassword?: string, filePath?: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      // Record in recent files history
      addRecentFile(fileName, undefined, filePath);

      // Dynamically load PDF engines on demand
      const { pdfRenderer } = await import('./services/pdfRenderer');
      const { PDFDocument } = await import('pdf-lib');
      const { pdfEngine } = await import('./services/pdfEngine');

      // Load into PDF.js renderer with password handling
      let pdfjsDoc: any = null;
      try {
        pdfjsDoc = await pdfRenderer.loadDocument(data.slice(0), initialPassword);
      } catch (err: any) {
        const isPasswordErr =
          err?.name === 'PasswordException' ||
          err?.message?.toLowerCase().includes('password') ||
          err?.message?.includes('NEED_PASSWORD') ||
          err?.message?.includes('INCORRECT_PASSWORD') ||
          err?.message?.includes('prompt()');
        if (isPasswordErr) {
          setIsLoading(false);
          setPasswordPromptDoc({
            data,
            fileName,
            error: initialPassword ? 'Incorrect password. Please try again.' : undefined,
          });
          setPasswordInput('');
          setShowPasswordText(false);
          return;
        } else {
          throw err;
        }
      }

      // Successfully authenticated & loaded - dismiss any password prompt modal
      setPasswordPromptDoc(null);
      setPasswordInput('');

      const numPages = pdfjsDoc.numPages;

      // Concurrently load all page viewports in parallel
      const pagePromises = Array.from({ length: numPages }, async (_, i) => {
        const page = await pdfjsDoc.getPage(i + 1);
        const vp = page.getViewport({ scale: 1.0 });
        return { pageNumber: i + 1, pageIndex: i, width: vp.width, height: vp.height, rotation: page.rotate };
      });
      const pages = await Promise.all(pagePromises);
      const pageOrder = pages.map((_, i) => i);

      // Calculate smart auto-fit zoom for mobile, tablet, and desktop viewports
      const screenW = window.innerWidth;
      const isMobile = screenW < 768;
      const isTablet = screenW >= 768 && screenW < 1024;
      const firstPageW = pages[0]?.width || 612;
      const availableW = isMobile ? screenW - 24 : isTablet ? screenW - 80 : screenW - 320;

      let fitZoom = 1.0;
      if (firstPageW > 0 && availableW > 0) {
        const fitScale = availableW / firstPageW;
        if (isMobile) {
          fitZoom = Math.max(0.35, Math.min(1.0, Math.floor(fitScale * 100) / 100));
        } else if (isTablet) {
          fitZoom = Math.max(0.45, Math.min(1.15, Math.floor(fitScale * 100) / 100));
        } else {
          fitZoom = 1.0;
        }
      }

      // Default to 1.0 (100% Actual Size matching Ctrl+0) on desktop as requested
      setZoom(IS_ELECTRON || (!isMobile && !isTablet) ? 1.0 : fitZoom);

      // On mobile or tablet screens, default sidebar to closed so PDF document gets 100% viewport width!
      if (isMobile || isTablet) {
        setIsSidebarOpen(false);
      }

      setDocState((prev) => {
        if (prev.fileBytes && prev.fileBytes !== data) {
          zeroizeBuffer(prev.fileBytes);
        }
        return {
          fileName,
          fileBytes: data,
          numPages,
          pages,
          pageRotations: {},
          deletedPages: new Set<number>(),
          pageOrder,
          textAnnotations: [],
          signatures: [],
          stamps: [],
          shapes: [],
          imageStamps: [],
          strikeouts: [],
          drawings: [],
          formFields: [],
        };
      });
      setCurrentPage(1);
      setToolMode('select');
      setCurrentView('editor');
      setIsLoading(false);
      trackEvent('pdf_loaded');

      // Check if a tool or modal was requested via URL query params
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const toolParam = urlParams.get('tool');
        if (toolParam === 'redact') {
          setToolMode('text');
          setTextIsRedact(true);
        } else if (toolParam === 'sign') {
          setIsSignatureModalOpen(true);
        }

        const modalParam = urlParams.get('modal');
        if (modalParam === 'compress') {
          setIsCompressModalOpen(true);
        } else if (modalParam === 'password') {
          setIsPasswordModalOpen(true);
        } else if (modalParam === 'merge' || modalParam === 'combine' || modalParam === 'split' || modalParam === 'arrange') {
          setIsMergeModalOpen(true);
        } else if (modalParam === 'pages') {
          setIsPageManagerOpen(true);
        }
      } catch (e) {}

      // Asynchronously extract form fields in background without blocking opening
      setTimeout(async () => {
        try {
          const { PDFDocument } = await import('pdf-lib');
          const { pdfEngine } = await import('./services/pdfEngine');
          const pdfLibDoc = await PDFDocument.load(data.slice(0), { ignoreEncryption: true });
          const rawFields = await pdfEngine.extractFormFields(pdfLibDoc);
          if (rawFields && rawFields.length > 0) {
            setDocState((prev) => ({ ...prev, formFields: rawFields }));
          }
        } catch (e) {}
      }, 300);

      // Generate thumbnails asynchronously after primary page render has completed
      setTimeout(async () => {
        try {
          const thumbs: string[] = [];
          const { pdfRenderer: renderer } = await import('./services/pdfRenderer');
          for (let i = 0; i < numPages; i++) {
            const t = await renderer.getPageThumbnail(i, 160);
            thumbs.push(t);
            setThumbnails([...thumbs]);
          }
        } catch (e) {}
      }, 700);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Error loading PDF:', err);
      setLoadError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [handleTriggerReview]);

  const openPdfFile = async (file: File) => {
    const nativePath =
      (IS_ELECTRON && window.electronAPI?.getPathForFile?.(file)) ||
      (file as any)?.path ||
      undefined;
    const arrayBuffer = await file.arrayBuffer();
    await loadPDFData(new Uint8Array(arrayBuffer), file.name, undefined, nativePath || undefined);
    try {
      localStorage.setItem('isa_editor_unlocked', 'true');
    } catch (e) {}
    setCurrentView('editor');
  };

  const handleOpenFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await openPdfFile(files[0]);
    e.target.value = '';
  };

  const handleConvertImagesToPdf = async (files: File[]) => {
    if (!files || files.length === 0) return;
    setIsLoading(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const { applyStandardMetadata } = await import('./utils/pdfMetadata');
      const pdfDoc = await PDFDocument.create();

      for (const file of files) {
        const rawBytes = new Uint8Array(await file.arrayBuffer());
        const mime = (file.type || '').toLowerCase();
        let embeddedImg: any = null;

        try {
          if (mime === 'image/jpeg' || mime === 'image/jpg' || /\.jpe?g$/i.test(file.name)) {
            embeddedImg = await pdfDoc.embedJpg(rawBytes);
          } else if (mime === 'image/png' || /\.png$/i.test(file.name)) {
            embeddedImg = await pdfDoc.embedPng(rawBytes);
          }
        } catch {
          embeddedImg = null;
        }

        // Universal canvas fallback for WebP, BMP, GIF, or mislabeled images
        if (!embeddedImg) {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
              const canvas = document.createElement('canvas');
              canvas.width = img.naturalWidth || img.width || 1200;
              canvas.height = img.naturalHeight || img.height || 1600;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0);
              }
              URL.revokeObjectURL(url);
              resolve(canvas.toDataURL('image/png'));
            };
            img.onerror = (err) => {
              URL.revokeObjectURL(url);
              reject(err);
            };
            img.src = url;
          });
          embeddedImg = await pdfDoc.embedPng(dataUrl);
        }

        const imgW = embeddedImg.width;
        const imgH = embeddedImg.height;
        // Scale cleanly to standard Letter width (612pt) while preserving exact aspect ratio
        const targetW = 612;
        const targetH = Math.max(100, Math.round((imgH / Math.max(1, imgW)) * targetW));
        const page = pdfDoc.addPage([targetW, targetH]);
        page.drawImage(embeddedImg, { x: 0, y: 0, width: targetW, height: targetH });
      }

      applyStandardMetadata(pdfDoc);
      const pdfBytes = await pdfDoc.save();
      const firstBase = (files[0].name || 'Converted_Image').replace(/\.[^/.]+$/, '');
      const outName = files.length === 1 ? `${firstBase}.pdf` : `${firstBase}_and_${files.length - 1}_more.pdf`;
      await loadPDFData(pdfBytes, outName);
      setToolMode('select');
    } catch (err) {
      console.error('Image to PDF conversion failed:', err);
      alert('Unable to convert image to PDF: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSample = async () => {
    const bytes = await createSamplePDF();
    await loadPDFData(bytes, 'Sample_Agreement.pdf');
  };

  const handleCreateBlankPDF = async (options: CreatePDFOptions) => {
    const blankBytes = await createBlankPDF(options);
    await loadPDFData(blankBytes, `New_Document_${options.pageSize}.pdf`);
    setToolMode('select');
  };

  const handleCloseDocument = () => {
    // Zero-fill active PDF document buffer & print preview buffer prior to deallocation
    zeroizeBuffer(docState.fileBytes);
    zeroizeBuffer(printPreviewPdfBytes);
    setPrintPreviewPdfBytes(null);
    setDocState(EMPTY_STATE);
    setCurrentPage(1);
    setZoom(1.0); // Reset zoom state to default whenever a document is closed and re-opened
    setIsFullscreen(false); // Reset fullscreen mode
    setToolMode('select');
    setPendingSignatureDataUrl(null);
    setThumbnails([]);
    historyRef.current = [];
    futureRef.current = [];
    updateHistoryState();
  };

  const handleMergeComplete = async (mergedBytes: Uint8Array, fileName: string) => {
    await loadPDFData(mergedBytes, fileName);
  };

  const handleUnlockPasswordDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordPromptDoc || !passwordInput.trim()) return;
    const docData = passwordPromptDoc.data;
    const docName = passwordPromptDoc.fileName;
    const enteredPass = passwordInput.trim();
    // Dismiss the prompt state immediately so it never lingers or pops twice
    setPasswordPromptDoc(null);
    setPasswordInput('');
    setIsLoading(true);
    await loadPDFData(docData, docName, enteredPass);
  };

  const handleRotatePage = (pageIndex: number) => {
    pushToHistory(docState);
    setDocState((prev) => ({
      ...prev,
      pageRotations: {
        ...prev.pageRotations,
        [pageIndex]: ((prev.pageRotations[pageIndex] || 0) + 90) % 360,
      },
    }));
  };

  const handleDeletePage = (pageIndex: number) => {
    pushToHistory(docState);
    setDocState((prev) => {
      const newDeleted = new Set(prev.deletedPages);
      newDeleted.add(pageIndex);
      return { ...prev, deletedPages: newDeleted };
    });
  };

  const handleMovePage = (fromSeqIdx: number, toSeqIdx: number) => {
    pushToHistory(docState);
    setDocState((prev) => {
      const activeIndices = prev.pageOrder.filter((idx) => !prev.deletedPages.has(idx));
      if (toSeqIdx < 0 || toSeqIdx >= activeIndices.length) return prev;
      const newActive = [...activeIndices];
      const [moved] = newActive.splice(fromSeqIdx, 1);
      newActive.splice(toSeqIdx, 0, moved);
      const deletedIndices = prev.pageOrder.filter((idx) => prev.deletedPages.has(idx));
      return { ...prev, pageOrder: [...newActive, ...deletedIndices] };
    });
  };

  const handleUpdateFieldValue = (fieldName: string, value: string | boolean) => {
    pushToHistory(docState);
    setActiveFormFieldName(fieldName);
    setDocState((prev) => ({
      ...prev,
      formFields: prev.formFields.map((f) =>
        f.name === fieldName || f.fieldName === fieldName
          ? {
              ...f,
              value,
              fontSize: f.fontSize || textFontSize || 10,
              fontColor: f.fontColor || textColor || '#000000',
              isRedact: f.isRedact !== undefined ? f.isRedact : Boolean(textIsRedact),
            }
          : f
      ),
    }));
  };

  const handleAddAnnotation = (ann: Omit<TextAnnotation, 'id'>) => {
    pushToHistory(docState);
    const newAnn: TextAnnotation = {
      ...ann,
      id: `text_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    };
    setDocState((prev) => ({ ...prev, textAnnotations: [...prev.textAnnotations, newAnn] }));
  };

  const handleUpdateAnnotation = (id: string, updated: Partial<TextAnnotation>) => {
    setDocState((prev) => ({
      ...prev,
      textAnnotations: prev.textAnnotations.map((a) => (a.id === id ? { ...a, ...updated } : a)),
    }));
  };

  const handleDeleteAnnotation = (id: string) => {
    pushToHistory(docState);
    setDocState((prev) => ({
      ...prev,
      textAnnotations: prev.textAnnotations.filter((a) => a.id !== id),
    }));
  };

  const [signatureModalTab, setSignatureModalTab] = useState<'draw' | 'type' | 'upload'>('draw');

  const notifyMonthlyQuotaStatus = useCallback((_used: number, _limit: number) => {
    // Silent during free uses 1-5; prompt only when the 5-document limit is reached
  }, []);

  const notifyMonthlyQuotaReached = useCallback(() => {
    setShowQuotaNoticeModal(true);
  }, []);

  const handleOpenSignatureModal = (tab: 'draw' | 'type' | 'upload' = 'draw') => {
    if (!canUseMonthlyQuotaFeature(isProActive, 'sign')) {
      notifyMonthlyQuotaReached();
      return;
    }
    setSignatureModalTab(tab);
    setIsSignatureModalOpen(true);
  };

  const handleSaveSignature = (dataUrl: string, saveLocally: boolean = true) => {
    if (saveLocally) {
      saveSignatureToStorage(dataUrl);
    }
    setPendingSignatureDataUrl(dataUrl);
    setToolMode('sign');
    setIsSignatureModalOpen(false);
  };

  const handleSelectSavedSignature = (dataUrl: string) => {
    if (!canUseMonthlyQuotaFeature(isProActive, 'sign')) {
      notifyMonthlyQuotaReached();
      return;
    }
    setPendingSignatureDataUrl(dataUrl);
    setToolMode('sign');
  };

  const handleAddSignatureAtCoords = (sigData: Omit<SignatureAnnotation, 'id'>) => {
    const quota = checkAndConsumeMonthlyQuota(isProActive, 'sign', docState.fileName || 'document.pdf');
    if (!quota.allowed) {
      setPendingSignatureDataUrl(null);
      setToolMode('select');
      notifyMonthlyQuotaReached();
      return;
    }
    pushToHistory(docState);
    const newSig: SignatureAnnotation = {
      ...sigData,
      id: `sig_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    setDocState((prev) => ({ ...prev, signatures: [...prev.signatures, newSig] }));
    setPendingSignatureDataUrl(null);
    setToolMode('select');
    if (!isProActive) {
      notifyMonthlyQuotaStatus(quota.used, quota.limit);
    }
  };

  const handleUpdateSignature = (id: string, updated: Partial<SignatureAnnotation>) => {
    setDocState((prev) => ({
      ...prev,
      signatures: prev.signatures.map((s) => (s.id === id ? { ...s, ...updated } : s)),
    }));
  };

  const handleDeleteSignature = (id: string) => {
    pushToHistory(docState);
    setDocState((prev) => ({ ...prev, signatures: prev.signatures.filter((s) => s.id !== id) }));
  };

  const handleAddDrawing = (drawing: Omit<FreehandDrawing, 'id'>) => {
    pushToHistory(docState);
    const newDraw: FreehandDrawing = {
      ...drawing,
      id: `draw_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    setDocState((prev) => ({ ...prev, drawings: [...prev.drawings, newDraw] }));
  };

  const handleDeleteDrawing = (id: string) => {
    pushToHistory(docState);
    setDocState((prev) => ({ ...prev, drawings: prev.drawings.filter((d) => d.id !== id) }));
  };

  const handleAddStamp = (stamp: Omit<StampAnnotation, 'id'>) => {
    pushToHistory(docState);
    const newStamp: StampAnnotation = {
      ...stamp,
      id: `stamp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    setDocState((prev) => ({ ...prev, stamps: [...prev.stamps, newStamp] }));
  };

  const handleUpdateStamp = (id: string, updates: Partial<StampAnnotation>) => {
    setDocState((prev) => ({
      ...prev,
      stamps: prev.stamps.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));
  };

  const handleDeleteStamp = (id: string) => {
    pushToHistory(docState);
    setDocState((prev) => ({ ...prev, stamps: prev.stamps.filter((s) => s.id !== id) }));
  };

  const handleAddStrikeout = (strike: Omit<StrikeoutAnnotation, 'id'>) => {
    pushToHistory(docState);
    const newStrike: StrikeoutAnnotation = {
      ...strike,
      id: `strike_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    setDocState((prev) => ({ ...prev, strikeouts: [...prev.strikeouts, newStrike] }));
  };

  const handleDeleteStrikeout = (id: string) => {
    pushToHistory(docState);
    setDocState((prev) => ({ ...prev, strikeouts: prev.strikeouts.filter((s) => s.id !== id) }));
  };

  const handleAddShape = (shape: Omit<ShapeAnnotation, 'id'>) => {
    pushToHistory(docState);
    const newShape: ShapeAnnotation = {
      ...shape,
      id: `shape_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    setDocState((prev) => ({ ...prev, shapes: [...(prev.shapes || []), newShape] }));
  };

  const handleUpdateShape = (id: string, updated: Partial<ShapeAnnotation>) => {
    setDocState((prev) => ({
      ...prev,
      shapes: (prev.shapes || []).map((sh) => (sh.id === id ? { ...sh, ...updated } : sh)),
    }));
  };

  const handleDeleteShape = (id: string) => {
    pushToHistory(docState);
    setDocState((prev) => ({ ...prev, shapes: (prev.shapes || []).filter((sh) => sh.id !== id) }));
  };

  const handleAddImageStamp = (imgData: Omit<ImageStampAnnotation, 'id'>) => {
    const quota = checkAndConsumeMonthlyQuota(isProActive, 'image', docState.fileName || 'document.pdf');
    if (!quota.allowed) {
      notifyMonthlyQuotaReached();
      return;
    }
    pushToHistory(docState);
    const newImg: ImageStampAnnotation = {
      ...imgData,
      id: `img_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    setDocState((prev) => ({ ...prev, imageStamps: [...(prev.imageStamps || []), newImg] }));
    if (!isProActive) {
      notifyMonthlyQuotaStatus(quota.used, quota.limit);
    }
  };

  const handleUpdateImageStamp = (id: string, updated: Partial<ImageStampAnnotation>) => {
    setDocState((prev) => ({
      ...prev,
      imageStamps: (prev.imageStamps || []).map((img) => (img.id === id ? { ...img, ...updated } : img)),
    }));
  };

  const handleDeleteImageStamp = (id: string) => {
    pushToHistory(docState);
    setDocState((prev) => ({ ...prev, imageStamps: (prev.imageStamps || []).filter((img) => img.id !== id) }));
  };

  const handleApplyWatermark = (options: WatermarkOptions) => {
    if (!docState.fileBytes || docState.pages.length === 0) return;
    pushToHistory(docState);

    const activePageIndices = docState.pageOrder.filter((idx) => !docState.deletedPages.has(idx));

    if (options.type === 'text' && options.text) {
      const newTextAnns: TextAnnotation[] = [];
      activePageIndices.forEach((pageIdx) => {
        const pageInfo = docState.pages.find((p) => p.pageIndex === pageIdx);
        const w = pageInfo?.width || 612;
        const h = pageInfo?.height || 792;

        let x = (w - (options.text!.length * (options.fontSize || 48) * 0.45)) / 2;
        let y = h / 2 - 20;

        if (options.position === 'top-left') {
          x = 40;
          y = 50;
        } else if (options.position === 'bottom-right') {
          x = w - 250;
          y = h - 80;
        }

        newTextAnns.push({
          id: `wm_text_${Date.now()}_${pageIdx}_${Math.random().toString(36).substring(2, 6)}`,
          pageIndex: pageIdx,
          x: Math.max(10, x),
          y: Math.max(10, y),
          text: options.text!,
          color: options.color || '#ef4444',
          fontSize: options.fontSize || 48,
          isRedact: false,
          opacity: options.opacity,
          rotation: options.rotation,
        });
      });

      setDocState((prev) => ({
        ...prev,
        textAnnotations: [...prev.textAnnotations, ...newTextAnns],
      }));
    } else if (options.type === 'image' && options.dataUrl) {
      const newSigs: SignatureAnnotation[] = [];
      activePageIndices.forEach((pageIdx) => {
        const pageInfo = docState.pages.find((p) => p.pageIndex === pageIdx);
        const w = pageInfo?.width || 612;
        const h = pageInfo?.height || 792;
        const imgW = 240;
        const imgH = 140;

        let x = (w - imgW) / 2;
        let y = (h - imgH) / 2;

        if (options.position === 'top-left') {
          x = 40;
          y = 40;
        } else if (options.position === 'bottom-right') {
          x = w - imgW - 40;
          y = h - imgH - 40;
        }

        newSigs.push({
          id: `wm_img_${Date.now()}_${pageIdx}_${Math.random().toString(36).substring(2, 6)}`,
          pageIndex: pageIdx,
          x: Math.max(10, x),
          y: Math.max(10, y),
          width: imgW,
          height: imgH,
          dataUrl: options.dataUrl!,
          opacity: options.opacity,
          rotation: options.rotation,
        });
      });

      setDocState((prev) => ({
        ...prev,
        signatures: [...prev.signatures, ...newSigs],
      }));
    }
  };

  const convertBytesToBase64 = (bytes: Uint8Array): string => {
    let binary = '';
    const chunkSize = 0x8000; // 32KB chunk limit
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const sub = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, Array.from(sub));
    }
    return btoa(binary);
  };

  const handleExportPDF = useCallback(async () => {
    if (!docState.fileBytes) {
      alert('No PDF document is currently open. Please open a PDF before exporting.');
      return;
    }
    const quota = checkAndConsumeMonthlyQuota(isProActive, 'export', docState.fileName || 'document.pdf');
    if (!quota.allowed) {
      notifyMonthlyQuotaReached();
      return;
    }
    setIsExporting(true);
    try {
      const { pdfEngine } = await import('./services/pdfEngine');
      const modifiedPdfBytes = await pdfEngine.exportDocument(docState);
      const defaultName = `Edited_${docState.fileName || 'document.pdf'}`;
      const blob = new Blob([modifiedPdfBytes as any], { type: 'application/pdf' });

      if (IS_ELECTRON && window.electronAPI) {
        const result = await window.electronAPI.showSaveDialog(defaultName);
        if (!result.canceled && result.filePath) {
          const base64 = convertBytesToBase64(modifiedPdfBytes);
          const writeResult = await window.electronAPI.writeFile(result.filePath, base64);
          if (!writeResult.success) throw new Error(writeResult.error);
          trackEvent('export_downloaded');
          if (!IS_ENTERPRISE_OFFLINE && !IS_ELECTRON) {
            setShowFeedbackPrompt(true);
            handleTriggerExportReview();
          }
        }
      } else {
        // Universal Export Dialog with editable filename (Save to Phone vs Share / Cloud Drive)
        setMobileExportData({ fileName: defaultName, blob, mimeType: 'application/pdf', title: 'Export PDF' });
        setIsMobileExportDialogOpen(true);
      }
    } catch (err) {
      console.error('Export error:', err);
      const errMsg = err instanceof Error ? err.message : String(err);
      alert(`Export failed: ${errMsg}`);
    } finally {
      setIsExporting(false);
    }
  }, [docState, isProActive, notifyMonthlyQuotaReached, handleTriggerExportReview]);

  const handleSavePDF = useCallback(async () => {
    if (!docState.fileBytes) {
      alert('No PDF document is currently open. Please open a PDF before exporting.');
      return;
    }
    const quota = checkAndConsumeMonthlyQuota(isProActive, 'save', docState.fileName || 'document.pdf');
    if (!quota.allowed) {
      notifyMonthlyQuotaReached();
      return;
    }
    setIsSaving(true);
    try {
      const { pdfEngine } = await import('./services/pdfEngine');
      const modifiedPdfBytes = await pdfEngine.exportDocument(docState);
      const saveName = docState.fileName ? docState.fileName : 'document.pdf';

      if (IS_ELECTRON && window.electronAPI) {
        const result = await window.electronAPI.showSaveDialog(saveName);
        if (!result.canceled && result.filePath) {
          const base64 = convertBytesToBase64(modifiedPdfBytes);
          const writeResult = await window.electronAPI.writeFile(result.filePath, base64);
          if (!writeResult.success) throw new Error(writeResult.error);
          handleTriggerExportReview();
        }
      } else {
        const blob = new Blob([modifiedPdfBytes as any], { type: 'application/pdf' });
        setMobileExportData({ fileName: saveName, blob, mimeType: 'application/pdf', title: 'Save Document' });
        setIsMobileExportDialogOpen(true);
      }
    } catch (err) {
      console.error('Save error:', err);
      const errMsg = err instanceof Error ? err.message : String(err);
      alert(`Save failed: ${errMsg}`);
    } finally {
      setIsSaving(false);
    }
  }, [docState, isProActive, notifyMonthlyQuotaReached]);

  const handlePrintPDF = useCallback(async () => {
    if (!docState.fileBytes) {
      alert('No PDF document is currently open. Please open a PDF before exporting.');
      return;
    }
    setIsPrinting(true);
    try {
      const { pdfEngine } = await import('./services/pdfEngine');
      const modifiedPdfBytes = await pdfEngine.exportDocument(docState);
      setPrintPreviewPdfBytes(new Uint8Array(modifiedPdfBytes));
      setIsPrintPreviewModalOpen(true);
    } catch (err) {
      console.error('Print preview preparation error:', err);
      const errMsg = err instanceof Error ? err.message : String(err);
      alert(`Print preview failed: ${errMsg}`);
    } finally {
      setIsPrinting(false);
    }
  }, [docState]);

  const handleExportMultiplePDFs = useCallback(
    async (mode: 'split_all' | 'custom_range', customRanges?: string) => {
      if (!docState.fileBytes) {
      alert('No PDF document is currently open. Please open a PDF before exporting.');
      return;
    }
      const quota = checkAndConsumeMonthlyQuota(isProActive, 'split');
      if (!quota.allowed) {
        setIsSaveMultipleModalOpen(false);
        notifyMonthlyQuotaReached();
        return;
      }
      setIsExportingMultiple(true);
      try {
        const { pdfEngine } = await import('./services/pdfEngine');
        const result = await pdfEngine.exportMultiplePDFs(docState, mode, customRanges);

        if (IS_ELECTRON && window.electronAPI) {
          const saveRes = await window.electronAPI.showSaveDialog(result.fileName);
          if (!saveRes.canceled && saveRes.filePath) {
            const base64 = convertBytesToBase64(result.data);
            const writeResult = await window.electronAPI.writeFile(saveRes.filePath, base64);
            if (!writeResult.success) throw new Error(writeResult.error);
          }
        } else {
          const blob = new Blob([result.data.buffer as ArrayBuffer], { type: 'application/zip' });
          setMobileExportData({ fileName: result.fileName, blob, mimeType: 'application/zip', title: 'Export Split PDFs (ZIP)' });
          setIsMobileExportDialogOpen(true);
        }
        if (!isProActive) {
          notifyMonthlyQuotaStatus(quota.used, quota.limit);
        }
      } catch (err) {
        console.error('Export multiple PDFs error:', err);
        const errMsg = err instanceof Error ? err.message : String(err);
        alert(`Export multiple PDFs failed: ${errMsg}`);
      } finally {
        setIsExportingMultiple(false);
      }
    },
    [docState, isProActive, notifyMonthlyQuotaReached, notifyMonthlyQuotaStatus]
  );

  const lastOpenedPayloadRef = useRef<{ fileName: string; time: number } | null>(null);

  const handleOpenPayloadData = useCallback(
    (payload: { fileName: string; base64Data: string; filePath?: string; action?: { tool?: string; modal?: string } }) => {
      try {
        const now = Date.now();
        if (
          lastOpenedPayloadRef.current &&
          lastOpenedPayloadRef.current.fileName === payload.fileName &&
          now - lastOpenedPayloadRef.current.time < 3000
        ) {
          return;
        }
        lastOpenedPayloadRef.current = { fileName: payload.fileName, time: now };

        const binaryString = atob(payload.base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        setCurrentView('editor');
        loadPDFData(bytes, payload.fileName, undefined, payload.filePath);

        if (payload.action?.tool === 'redact') {
          setToolMode('text');
          setTextIsRedact(true);
        } else if (payload.action?.tool === 'sign') {
          setIsSignatureModalOpen(true);
        }

        if (payload.action?.modal === 'compress') {
          setIsCompressModalOpen(true);
        } else if (payload.action?.modal === 'password') {
          setIsPasswordModalOpen(true);
        } else if (payload.action?.modal === 'pages' || payload.action?.modal === 'split') {
          setIsPageManagerOpen(true);
        }
      } catch (err) {
        console.error('Failed to parse system opened PDF payload:', err);
      }
    },
    [loadPDFData]
  );

  const handleExportPDFRef = useRef(handleExportPDF);
  handleExportPDFRef.current = handleExportPDF;

  const handleOpenPayloadDataRef = useRef(handleOpenPayloadData);
  handleOpenPayloadDataRef.current = handleOpenPayloadData;

  const handleLoadSampleRef = useRef(handleLoadSample);
  handleLoadSampleRef.current = handleLoadSample;

  const handleToggleFullscreen = useCallback(() => {
    if (window.electronAPI?.toggleFullscreen) {
      window.electronAPI.toggleFullscreen();
      return;
    }

    // On native mobile apps (iOS & Android) or iOS WKWebView (capacitor://localhost), the app already
    // occupies the entire physical device screen. Calling the browser's DOM Fullscreen API throws
    // "TypeError: Not allowed" in iOS WKWebView. Instead, seamlessly toggle distraction-free reading mode!
    if (isNativeMobileApp() || isIOSPlatform()) {
      setIsFullscreen((prev) => !prev);
      return;
    }

    try {
      if (!document.fullscreenElement) {
        if (document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === 'function') {
          const req = document.documentElement.requestFullscreen();
          if (req && typeof req.catch === 'function') {
            req.catch(() => {});
          }
        }
        setIsFullscreen(true);
      } else {
        if (typeof document.exitFullscreen === 'function') {
          const ex = document.exitFullscreen();
          if (ex && typeof ex.catch === 'function') {
            ex.catch(() => {});
          }
        }
        setIsFullscreen(false);
      }
    } catch (e) {
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  // Global shortcuts: Zoom (Ctrl +, Ctrl -, Ctrl 0), Fullscreen (F11), and Escape
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Global PDF document zoom shortcuts
      if (e.ctrlKey || e.metaKey) {
        if (e.key === '=' || e.key === '+' || e.code === 'Equal' || e.code === 'NumpadAdd') {
          e.preventDefault();
          setZoom((prev) => Math.min(3.0, Math.round((prev + 0.15) * 100) / 100));
          return;
        }
        if (e.key === '-' || e.key === '_' || e.code === 'Minus' || e.code === 'NumpadSubtract') {
          e.preventDefault();
          setZoom((prev) => Math.max(0.3, Math.round((prev - 0.15) * 100) / 100));
          return;
        }
        if (e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0') {
          e.preventDefault();
          setZoom(1.0);
          return;
        }
      }

      if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (e.key === 'Escape' && isFullscreen) {
        if (window.electronAPI?.setFullscreen) {
          window.electronAPI.setFullscreen(false);
        } else if (document.fullscreenElement) {
          try {
            document.exitFullscreen?.().catch(() => {});
          } catch (e) {}
          setIsFullscreen(false);
        } else {
          setIsFullscreen(false);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isFullscreen, handleToggleFullscreen]);

  // Sync fullscreen state if user exits via browser chrome or OS gesture
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !isNativeMobileApp() && !isIOSPlatform()) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Wire up Electron native menu events & system file association events once on mount
  useEffect(() => {
    if (!IS_ELECTRON || !window.electronAPI) return;
    const api = window.electronAPI;
    api.onOpenFile(() => {
      if (api.showOpenDialog) {
        api.showOpenDialog();
      } else {
        document.getElementById('__pdf-file-input__')?.click();
      }
    });
    api.onLoadSample(() => handleLoadSampleRef.current());
    api.onExportPDF(() => handleExportPDFRef.current());
    api.onOpenPdfPayload((payload) => handleOpenPayloadDataRef.current(payload));
    api.onSetFullscreenState?.((isFull: boolean) => setIsFullscreen(isFull));
    api.onZoomIn?.(() => setZoom((prev) => Math.min(3.0, Math.round((prev + 0.15) * 100) / 100)));
    api.onZoomOut?.(() => setZoom((prev) => Math.max(0.3, Math.round((prev - 0.15) * 100) / 100)));
    api.onZoomActual?.(() => setZoom(1.0));
    api.isFullscreen?.().then((full) => {
      if (typeof full === 'boolean') setIsFullscreen(full);
    });

    api.requestPendingPdfPayload().then((payload) => {
      if (payload) handleOpenPayloadDataRef.current(payload);
    });

    return () => {
      api.removeAllListeners('menu-open-file');
      api.removeAllListeners('menu-load-sample');
      api.removeAllListeners('menu-export-pdf');
      api.removeAllListeners('open-pdf-payload');
      api.removeAllListeners('set-fullscreen-state');
      api.removeAllListeners('menu-zoom-in');
      api.removeAllListeners('menu-zoom-out');
      api.removeAllListeners('menu-zoom-actual');
    };
  }, []);

  // Android native file association (Intent ACTION_VIEW / ACTION_SEND) listener & Chrome Extension bridge
  useEffect(() => {
    // 1. Android runtime listener (when app is already running in background)
    const handleAndroidOpenPdf = (event: any) => {
      const payload = event?.detail;
      if (payload && payload.base64Data) {
        handleOpenPayloadData(payload);
      }
    };
    window.addEventListener('androidOpenPdf', handleAndroidOpenPdf);

    // 2. Android cold-boot check (when app is launched by tapping a PDF while closed)
    const checkAndroidColdBoot = () => {
      try {
        const bridge = (window as any).AndroidPdfBridge;
        if (bridge && typeof bridge.getPendingPdf === 'function') {
          const raw = bridge.getPendingPdf();
          if (raw && raw.length > 10) {
            const payload = JSON.parse(raw);
            if (payload && payload.base64Data) {
              handleOpenPayloadData(payload);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load cold boot Android PDF:', err);
      }
    };
    checkAndroidColdBoot();
    const tCold = setTimeout(checkAndroidColdBoot, 500);

    // Expose global direct loader for Chrome Extension injection
    (window as any).__ISA_OPEN_PAYLOAD__ = (payload: any) => {
      if (payload && payload.base64Data) {
        handleOpenPayloadData(payload);
      }
    };

    // 3. Chrome Extension bridge (dropped or opened via right-click / popup)
    const checkExtensionPendingPdf = () => {
      try {
        const incoming = localStorage.getItem('__isa_incoming_pdf__');
        if (incoming) {
          localStorage.removeItem('__isa_incoming_pdf__');
          const payload = JSON.parse(incoming);
          if (payload && payload.base64Data) {
            handleOpenPayloadData(payload);
          }
        }
      } catch (e) {}
    };
    checkExtensionPendingPdf();
    const intervalExt = setInterval(checkExtensionPendingPdf, 200);
    const stopExtTimer = setTimeout(() => clearInterval(intervalExt), 4000);

    // 4. Remote PDF URL query param (e.g. ?pdfUrl=https://... or ?openPdf=...)
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const pdfUrl = urlParams.get('pdfUrl');
      if (pdfUrl) {
        fetch(pdfUrl)
          .then((res) => res.arrayBuffer())
          .then((buf) => {
            const fileName = pdfUrl.split('/').pop()?.split('?')[0] || 'remote_document.pdf';
            setCurrentView('editor');
            loadPDFData(new Uint8Array(buf), fileName);
          })
          .catch((err) => {
            console.warn('Could not auto-fetch remote PDF URL from parameter:', err);
          });
      }
    } catch (e) {}

    return () => {
      window.removeEventListener('androidOpenPdf', handleAndroidOpenPdf);
      clearTimeout(tCold);
      clearInterval(intervalExt);
      clearTimeout(stopExtTimer);
      delete (window as any).__ISA_OPEN_PAYLOAD__;
    };
  }, [handleOpenPayloadData, loadPDFData]);

  // Automatically launch into PDF Editor Workspace for Desktop App (Electron) or direct link
  useEffect(() => {
    try {
      const isFileProtocol = window.location.protocol === 'file:';
      const isElectronEnv = typeof window !== 'undefined' && ((window as any).electronAPI !== undefined || isFileProtocol);
      const urlParams = new URLSearchParams(window.location.search);
      const hasEditorQuery = urlParams.get('editor') === 'true' || window.location.hash.includes('editor');

      if (isElectronEnv || hasEditorQuery) {
        setCurrentView('editor');

        const toolParam = urlParams.get('tool');
        if (toolParam === 'redact') {
          setToolMode('text');
          setTextIsRedact(true);
        } else if (toolParam === 'sign') {
          setIsSignatureModalOpen(true);
          setTimeout(() => {
            const fi = document.getElementById('__pdf-file-input__');
            if (fi) fi.click();
          }, 350);
        }

        const modalParam = urlParams.get('modal');
        if (modalParam === 'compress') {
          setIsCompressModalOpen(true);
          setTimeout(() => {
            const fi = document.getElementById('__pdf-file-input__');
            if (fi) fi.click();
          }, 350);
        } else if (modalParam === 'password') {
          setIsPasswordModalOpen(true);
          setTimeout(() => {
            const fi = document.getElementById('__pdf-file-input__');
            if (fi) fi.click();
          }, 350);
        } else if (modalParam === 'merge' || modalParam === 'combine' || modalParam === 'split' || modalParam === 'arrange') {
          setIsMergeModalOpen(true);
        } else if (modalParam === 'pages') {
          setIsPageManagerOpen(true);
        } else if (modalParam === 'create') {
          setIsCreateModalOpen(true);
        } else if (modalParam === 'image' || modalParam === 'scan') {
          setIsScanModalOpen(true);
        }
      } else {
        setCurrentView('landing');
      }
    } catch (e) {
      setCurrentView('landing');
    }
  }, []);

  const handleLaunchEditor = () => {
    try {
      localStorage.setItem('isa_editor_unlocked', 'true');
    } catch (e) {}
    setCurrentView('editor');
  };

  useEffect(() => {
    const onHashChange = () => {
      setActiveSigningRoute(parseSigningHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (!IS_ENTERPRISE_OFFLINE && activeSigningRoute && ISASignRecipientView) {
    return (
      <Suspense fallback={null}>
        <ISASignRecipientView
          envelopeId={activeSigningRoute.envelopeId}
          keyBase64Url={activeSigningRoute.keyBase64Url}
          onExit={() => {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
            setActiveSigningRoute(null);
          }}
        />
      </Suspense>
    );
  }

  if (!IS_ENTERPRISE_OFFLINE && isISASignStudioOpen && ISASignStudio) {
    return (
      <Suspense fallback={null}>
        <ISASignStudio
          initialTab={isaSignStudioTab}
          workspacePdfBytes={docState.fileBytes}
          workspaceTitle={docState.fileName}
          onBack={() => setIsISASignStudioOpen(false)}
          onOpenUpgrade={() => handleOpenCheckout('annual')}
          onOpenSigningUrl={(signingUrl) => {
            const hashIdx = signingUrl.indexOf('#');
            if (hashIdx !== -1) {
              const hash = signingUrl.slice(hashIdx);
              window.location.hash = hash;
              setActiveSigningRoute(parseSigningHash(hash));
            }
          }}
        />
        {isCheckoutModalOpen && CheckoutPaywallModal && (
          <CheckoutPaywallModal
            isOpen={isCheckoutModalOpen}
            initialPlan={checkoutPlan}
            onClose={() => setIsCheckoutModalOpen(false)}
            onPaymentSuccess={() => {
              try {
                localStorage.setItem('isa_pro_active', 'true');
              } catch (e) {}
              setIsProActive(true);
              setShowProWelcomeModal(true);
            }}
          />
        )}
      </Suspense>
    );
  }

  if (!IS_ENTERPRISE_OFFLINE && isISASignLandingOpen && ISASignLandingPage) {
    return (
      <Suspense fallback={null}>
        <ISASignLandingPage
          onBack={() => setIsISASignLandingOpen(false)}
          onLaunchStudio={(tab) => {
            setIsaSignStudioTab(tab === 'verify' ? 'verify' : 'home');
            setIsISASignStudioOpen(true);
          }}
          onOpenCheckout={handleOpenCheckout}
        />
        {isCheckoutModalOpen && CheckoutPaywallModal && (
          <CheckoutPaywallModal
            isOpen={isCheckoutModalOpen}
            initialPlan={checkoutPlan}
            onClose={() => setIsCheckoutModalOpen(false)}
            onPaymentSuccess={() => {
              try {
                localStorage.setItem('isa_pro_active', 'true');
              } catch (e) {}
              setIsProActive(true);
              setShowProWelcomeModal(true);
            }}
          />
        )}
      </Suspense>
    );
  }

  if (!IS_ENTERPRISE_OFFLINE && currentView === 'landing' && !IS_ELECTRON) {
    return (
      <Suspense fallback={null}>
        <input
          id="__pdf-file-input__"
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={handleOpenFile}
        />
        {isNativeOrMobilePreview() ? (
          <MobileHomeDashboard
            activeTheme={activeTheme}
            isProActive={isProActive}
            onOpenPdfFile={openPdfFile}
            onOpenOcrFile={async (file) => {
              await openPdfFile(file);
              setIsOcrModalOpen(true);
            }}
            onOpenCompressFile={async (file) => {
              await openPdfFile(file);
              setIsCompressModalOpen(true);
            }}
            onLoadSample={() => {
              setCurrentView('editor');
              handleLoadSample();
            }}
            onOpenRecentFile={(item) => {
              setCurrentView('editor');
              handleOpenRecentFile(item);
            }}
            onOpenISASignStudio={(tab) => {
              if (tab !== 'verify' && !readVerifiedWebUser()) {
                setIsMobileSignOnboardingOpen(true);
                return;
              }
              setIsaSignStudioTab(tab === 'verify' ? 'verify' : 'home');
              setIsISASignStudioOpen(true);
            }}
            onOpenScanModal={() => setIsScanModalOpen(true)}
            onOpenMergeModal={() => {
              setCurrentView('editor');
              setIsMergeModalOpen(true);
            }}
            onOpenCreateModal={() => {
              setCurrentView('editor');
              setIsCreateModalOpen(true);
            }}
            onOpenThemeModal={() => setIsThemeModalOpen(true)}
            onOpenUserGuide={() => setIsUserGuideModalOpen(true)}
            onOpenReviewModal={() => setIsReviewModalOpen(true)}
            onOpenCheckout={handleOpenCheckout}
          />
        ) : (
          <LandingPage
            onLaunchEditor={handleLaunchEditor}
            onOpenDroppedFile={openPdfFile}
            onOpenISASignLanding={() => {
              try {
                sessionStorage.setItem('isa_sign_auto_demo_pending', '1');
              } catch {}
              setIsISASignLandingOpen(true);
              window.scrollTo({ top: 0 });
            }}
            themePreset={themePreset}
            activeTheme={activeTheme}
            onOpenThemeModal={() => setIsThemeModalOpen(true)}
            onOpenUserGuide={() => setIsUserGuideModalOpen(true)}
            onOpenScanModal={() => setIsScanModalOpen(true)}
            isProActive={isProActive}
            onOpenCheckout={handleOpenCheckout}
          />
        )}
        {isMobileSignOnboardingOpen && (
          <MobileISASignOnboardingModal
            isOpen={isMobileSignOnboardingOpen}
            onClose={() => setIsMobileSignOnboardingOpen(false)}
            onComplete={() => {
              setIsMobileSignOnboardingOpen(false);
              setIsaSignStudioTab('home');
              setIsISASignStudioOpen(true);
            }}
          />
        )}
        {pendingSigSetupUser && (
          <FirstTimeSignatureModal
            isOpen={true}
            defaultName={pendingSigSetupUser.name}
            onClose={() => setPendingSigSetupUser(null)}
            onComplete={() => {
              setPendingSigSetupUser(null);
              setIsISASignLandingOpen(false);
              setIsaSignStudioTab('home');
              setIsISASignStudioOpen(true);
            }}
          />
        )}
        {isScanModalOpen && (
          <ScanModal
            isOpen={isScanModalOpen}
            onClose={() => setIsScanModalOpen(false)}
            isProActive={isProActive}
            onRequirePro={notifyMonthlyQuotaReached}
            onExportSuccess={handleTriggerExportReview}
            onScanComplete={(pdfBytes, fileName) => {
              loadPDFData(pdfBytes, fileName);
              setCurrentView('editor');
            }}
          />
        )}
        {!IS_ENTERPRISE_OFFLINE && showQuotaNoticeModal && (
          <QuotaNoticeModal
            isOpen={showQuotaNoticeModal}
            onClose={() => setShowQuotaNoticeModal(false)}
            onUpgrade={() => {
              setShowQuotaNoticeModal(false);
              handleOpenCheckout('annual');
            }}
          />
        )}
        {!IS_ENTERPRISE_OFFLINE && isCheckoutModalOpen && CheckoutPaywallModal && (
          <CheckoutPaywallModal
            isOpen={isCheckoutModalOpen}
            initialPlan={checkoutPlan}
            onClose={handleCloseCheckoutModal}
            onPaymentSuccess={(plan) => {
              try {
                localStorage.setItem('isa_pro_active', 'true');
              } catch (e) {}
              setIsProActive(true);
              setShowPostActionOfferToast(false);
              setShowPaywallDismissPoll(false);
              setShowProWelcomeModal(true);
              if (!IS_IOS_APPSTORE) syncProStatusToServer(plan || 'Pro');
            }}
          />
        )}
        {!IS_ENTERPRISE_OFFLINE && (
          <>
            <LimitedTimeOfferBanner
              variant="post-action"
              isProActive={isProActive}
              visible={showPostActionOfferToast}
              onDismiss={() => setShowPostActionOfferToast(false)}
              onUpgrade={(plan) => handleOpenCheckout(plan || 'lifetime')}
            />
            <PaywallDismissFeedbackPoll
              isOpen={showPaywallDismissPoll}
              onComplete={() => setShowPaywallDismissPoll(false)}
            />
          </>
        )}
        {isThemeModalOpen && (
          <ThemeModal
            isOpen={isThemeModalOpen}
            onClose={() => setIsThemeModalOpen(false)}
            currentPreset={themePreset}
            onSelectPreset={(p) => {
              setThemePreset(p);
              try {
                localStorage.setItem('isa_theme_preset', p);
              } catch (e) {}
            }}
            onOpenCheckout={() => {
              setIsThemeModalOpen(false);
              setIsCheckoutModalOpen(true);
            }}
          />
        )}
        {isUserGuideModalOpen && (
          <UserGuideModal
            isOpen={isUserGuideModalOpen}
            onClose={() => setIsUserGuideModalOpen(false)}
          />
        )}
        {!IS_ENTERPRISE_OFFLINE && !IS_ELECTRON && typeof window !== 'undefined' && window.location.protocol !== 'file:' && isReviewModalOpen && ReviewModal && (
          <ReviewModal
            isOpen={isReviewModalOpen}
            onClose={() => setIsReviewModalOpen(false)}
          />
        )}
      </Suspense>
    );
  }

  const pageOrder = docState?.pageOrder || [];
  const deletedPages = docState?.deletedPages || new Set<number>();
  const activePagesCount = pageOrder.filter((idx) => !deletedPages.has(idx)).length;
  const hasDocument = Boolean(docState?.fileBytes);

  const isLight = activeTheme?.id === 'light_pearl' || activeTheme?.id === 'gold_sunlight';

  return (
    <Suspense fallback={null}>
      <input
        id="__pdf-file-input__"
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={handleOpenFile}
      />
      <div className={`flex flex-col h-screen w-screen ${activeTheme?.bgClass || 'bg-slate-950'} ${isLight ? 'text-slate-900' : 'text-slate-100'} overflow-hidden font-sans transition-colors duration-500`}>
      {!isFullscreen && (
        <HeaderToolbar
          activeTheme={activeTheme}
          isElectron={IS_ELECTRON}
          onGoToLandingPage={IS_ELECTRON ? undefined : () => setCurrentView('landing')}
          onCloseDocument={handleCloseDocument}
          isProActive={isProActive}
          onOpenCheckout={IS_ENTERPRISE_OFFLINE ? undefined : () => handleOpenCheckout()}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={canUndo}
          canRedo={canRedo}
          toolMode={toolMode}
          setToolMode={setToolMode}
          currentPage={currentPage}
          totalPages={activePagesCount}
          onPageChange={setCurrentPage}
          zoom={zoom}
          onZoomChange={setZoom}
          onFitToWidth={handleFitToWidth}
          onOpenFile={handleOpenFile}
          onLoadSample={handleLoadSample}
          onOpenSignatureModal={handleOpenSignatureModal}
          onOpenISASign={
            IS_ENTERPRISE_OFFLINE
              ? undefined
              : (tab = 'send') => {
                  setIsaSignStudioTab(tab === 'verify' ? 'verify' : 'home');
                  setIsISASignStudioOpen(true);
                }
          }
          onOpenWatermarkModal={() => setIsWatermarkModalOpen(true)}
          onOpenPageManager={() => setIsPageManagerOpen(true)}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          onOpenMergeModal={() => setIsMergeModalOpen(true)}
          onOpenSaveMultipleModal={() => {
            if (!canUseMonthlyQuotaFeature(isProActive, 'split')) {
              notifyMonthlyQuotaReached();
              return;
            }
            setIsSaveMultipleModalOpen(true);
          }}
          onOpenPremiumExportModal={handleOpenPremiumExportModal}
          onOpenRecentFile={handleOpenRecentFile}
          onSelectSavedSignature={handleSelectSavedSignature}
          onRotatePage={handleRotatePage}
          onSavePDF={handleSavePDF}
          onExportPDF={handleExportPDF}
          onPrintPDF={handlePrintPDF}
          isSaving={isSaving}
          isExporting={isExporting}
          isPrinting={isPrinting}
          hasDocument={hasDocument}
          onOpenThemeModal={() => setIsThemeModalOpen(true)}
          textFontSize={textFontSize}
          setTextFontSize={handleSetTextFontSize}
          textFontFamily={textFontFamily}
          setTextFontFamily={handleSetTextFontFamily}
          textColor={textColor}
          setTextColor={handleSetTextColor}
          textIsRedact={textIsRedact}
          setTextIsRedact={handleSetTextIsRedact}
          textIsUnderline={textIsUnderline}
          setTextIsUnderline={setTextIsUnderline}
          shapeStrokeColor={shapeStrokeColor}
          setShapeStrokeColor={setShapeStrokeColor}
          shapeFillColor={shapeFillColor}
          setShapeFillColor={setShapeFillColor}
          shapeStrokeWidth={shapeStrokeWidth}
          setShapeStrokeWidth={setShapeStrokeWidth}
          onAddImageStamp={handleAddImageStamp}
          onOpenPasswordModal={(mode) => {
            setPasswordModalMode(mode);
            setIsPasswordModalOpen(true);
          }}
          onOpenCompressModal={() => setIsCompressModalOpen(true)}
          onOpenOcrModal={() => setIsOcrModalOpen(true)}
          onOpenScanModal={() => setIsScanModalOpen(true)}
          onOpenDesktopDownloadModal={() => setIsAppDownloadModalOpen(true)}
        />
      )}

      {/* Persistent On-The-Go Limited-Time Offer Strip (Reappears every 3 min while editing; hidden for Pro/Enterprise) */}
      {!isFullscreen && !IS_ENTERPRISE_OFFLINE && (
        <LimitedTimeOfferBanner
          variant="editor-strip"
          isProActive={isProActive}
          onUpgrade={(plan) => handleOpenCheckout(plan || 'lifetime')}
        />
      )}

      <div className="flex flex-1 overflow-hidden relative">
        {hasDocument && !isFullscreen && (
          <Sidebar
            state={docState}
            thumbnails={thumbnails}
            currentPage={currentPage}
            onSelectPage={setCurrentPage}
            onRotatePage={handleRotatePage}
            onDeletePage={handleDeletePage}
            isOpen={isSidebarOpen}
            onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          />
        )}

        {/* Loading overlay */}
        {isLoading && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur">
            <div className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-sm font-semibold text-cyan-300">Processing PDF Document...</p>
          </div>
        )}

        {/* Load error overlay */}
        {loadError && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-rose-900/90 border border-rose-700 rounded-xl px-6 py-3 text-xs text-rose-200 shadow-xl max-w-md text-center">
            <span className="font-bold text-rose-300">Error:</span> {loadError}
          </div>
        )}

        <PDFCanvasViewer
          onSetToolMode={setToolMode}
          state={docState}
          currentPage={currentPage}
          onPageVisibleChange={setCurrentPage}
          zoom={zoom}
          onZoomChange={setZoom}
          onFitToWidth={handleFitToWidth}
          toolMode={toolMode}
          pendingSignatureDataUrl={pendingSignatureDataUrl}
          onCloseDocument={handleCloseDocument}
          onUpdateFieldValue={handleUpdateFieldValue}
          onFocusFormField={(name) => setActiveFormFieldName(name)}
          onAddAnnotation={handleAddAnnotation}
          onUpdateAnnotation={handleUpdateAnnotation}
          onDeleteAnnotation={handleDeleteAnnotation}
          onAddSignatureAtCoords={handleAddSignatureAtCoords}
          onUpdateSignature={handleUpdateSignature}
          onDeleteSignature={handleDeleteSignature}
          onAddDrawing={handleAddDrawing}
          onDeleteDrawing={handleDeleteDrawing}
          onAddStamp={handleAddStamp}
          onUpdateStamp={handleUpdateStamp}
          onDeleteStamp={handleDeleteStamp}
          onAddStrikeout={handleAddStrikeout}
          onDeleteStrikeout={handleDeleteStrikeout}
          onAddShape={handleAddShape}
          onUpdateShape={handleUpdateShape}
          onDeleteShape={handleDeleteShape}
          onAddImageStamp={handleAddImageStamp}
          onUpdateImageStamp={handleUpdateImageStamp}
          onDeleteImageStamp={handleDeleteImageStamp}
          onOpenFile={handleOpenFile}
          onLoadSample={handleLoadSample}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          onOpenMergeModal={() => setIsMergeModalOpen(true)}
          onOpenScanModal={() => setIsScanModalOpen(true)}
          onOpenOcrFile={async (file) => {
            await openPdfFile(file);
            setIsOcrModalOpen(true);
          }}
          onConvertImagesToPdf={IS_ELECTRON ? handleConvertImagesToPdf : undefined}
          onOpenSignatureModal={handleOpenSignatureModal}
          isLoading={isLoading}
          textColor={textColor}
          setTextColor={handleSetTextColor}
          textFontSize={textFontSize}
          setTextFontSize={handleSetTextFontSize}
          textFontFamily={textFontFamily}
          setTextFontFamily={handleSetTextFontFamily}
          textIsRedact={textIsRedact}
          setTextIsRedact={handleSetTextIsRedact}
          textIsUnderline={textIsUnderline}
          setTextIsUnderline={setTextIsUnderline}
          shapeStrokeColor={shapeStrokeColor}
          shapeFillColor={shapeFillColor}
          shapeStrokeWidth={shapeStrokeWidth}
          activeTheme={activeTheme}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
        />
      </div>

      {/* Universal Export Save Modal with Editable File Name (Save to Phone vs Share / Cloud Drive) */}
      <ExportSaveModal
        isOpen={isMobileExportDialogOpen && !!mobileExportData}
        onClose={() => setIsMobileExportDialogOpen(false)}
        initialFileName={mobileExportData?.fileName || 'document.pdf'}
        blob={mobileExportData?.blob}
        mimeType={mobileExportData?.mimeType || 'application/pdf'}
        title={mobileExportData?.title || 'Export PDF'}
        onSaveSuccess={(msg) => {
          setStorageToastMessage(msg);
          setTimeout(() => setStorageToastMessage(null), 4000);
          if (!IS_ENTERPRISE_OFFLINE && !IS_ELECTRON) {
            setShowFeedbackPrompt(true);
            handleTriggerExportReview();
          }
        }}
      />

      {/* Storage Toast Alert */}
      {storageToastMessage && (
        <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-50 bg-emerald-950/95 border border-emerald-500/60 text-emerald-100 px-4 py-2.5 rounded-full shadow-2xl backdrop-blur-md flex items-center space-x-2 text-xs font-bold animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{storageToastMessage}</span>
        </div>
      )}

      {/* Non-Intrusive Feedback Prompt after Export (Web/Mobile only — disabled on Desktop) */}
      {!IS_ENTERPRISE_OFFLINE && !IS_ELECTRON && showFeedbackPrompt && (
        <div className="fixed bottom-6 right-4 sm:right-6 max-w-sm bg-slate-900/95 border border-cyan-500/40 text-slate-100 rounded-2xl shadow-2xl p-4 z-50 flex items-start space-x-3 backdrop-blur-xl animate-fadeIn">
          <div className="p-2 bg-cyan-500/10 rounded-xl text-cyan-400 shrink-0">
            <Sparkles className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-slate-200 leading-relaxed">
              Enjoying ISA Secure PDF? It's 100% free and private.{' '}
              <button
                onClick={() => {
                  setShowFeedbackPrompt(false);
                  setIsReviewModalOpen(true);
                }}
                className="text-cyan-400 font-bold underline hover:text-cyan-300"
              >
                Tap here if you'd like to leave quick feedback!
              </button>
            </p>
          </div>
          <button
            onClick={() => setShowFeedbackPrompt(false)}
            className="p-1 text-slate-400 hover:text-white rounded-lg transition"
            title="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Signature Modal */}
      <SignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => setIsSignatureModalOpen(false)}
        onSaveSignature={handleSaveSignature}
        initialTab={signatureModalTab}
        isProActive={isProActive}
        onOpenCheckout={handleOpenCheckout}
      />

      {/* ISA Sign (DocuSign-Style Send & Verify Seal — Excluded in Enterprise Offline Build) */}
      {!IS_ENTERPRISE_OFFLINE && ISASignModal && (
        <ISASignModal
          isOpen={isISASignModalOpen}
          onClose={() => setIsISASignModalOpen(false)}
          initialTab={isaSignTab}
          pdfBytes={docState.fileBytes}
          documentTitle={docState.fileName || 'Document.pdf'}
          onOpenSigningUrl={(signingUrl) => {
            const hashIdx = signingUrl.indexOf('#');
            if (hashIdx !== -1) {
              const hash = signingUrl.slice(hashIdx);
              window.location.hash = hash;
              setActiveSigningRoute(parseSigningHash(hash));
            }
          }}
        />
      )}

      {/* Page Manager Grid Modal */}
      <PageManagerModal
        isOpen={isPageManagerOpen}
        onClose={() => setIsPageManagerOpen(false)}
        state={docState}
        thumbnails={thumbnails}
        onRotatePage={handleRotatePage}
        onDeletePage={handleDeletePage}
        onMovePage={handleMovePage}
        onOpenFile={() => document.getElementById('__pdf-file-input__')?.click()}
        onOpenMergeModal={() => setIsMergeModalOpen(true)}
      />

      {/* Create Blank PDF Modal */}
      <CreatePDFModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreatePDF={handleCreateBlankPDF}
        onOpenCheckout={handleOpenCheckout}
      />

      {/* Merge / Combine PDFs Modal */}
      <MergePDFModal
        isOpen={isMergeModalOpen}
        onClose={() => setIsMergeModalOpen(false)}
        onMergeComplete={handleMergeComplete}
      />

      {/* Save / Export Multiple PDFs Modal */}
      <SaveMultiplePDFsModal
        isOpen={isSaveMultipleModalOpen}
        onClose={() => setIsSaveMultipleModalOpen(false)}
        state={docState}
        onExportMultiple={handleExportMultiplePDFs}
        isProcessing={isExportingMultiple}
      />

      {/* Premium Format Export & Converter Modal */}
      <PremiumExportModal
        isOpen={isPremiumExportModalOpen}
        onClose={() => setIsPremiumExportModalOpen(false)}
        state={docState}
        initialFormat={premiumExportFormat}
        isProActive={isProActive}
        onOpenCheckout={handleOpenCheckout}
        onExportSuccess={handleTriggerExportReview}
      />

      {/* Custom Watermark & Logo Overlay Modal */}
      <WatermarkModal
        isOpen={isWatermarkModalOpen}
        onClose={() => setIsWatermarkModalOpen(false)}
        onApplyWatermark={handleApplyWatermark}
      />

      {/* Theme & Background Customizer Modal */}
      <ThemeModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        currentPreset={themePreset}
        onSelectPreset={(p) => {
          setThemePreset(p);
          try {
            localStorage.setItem('isa_theme_preset', p);
          } catch (e) {}
        }}
        onOpenCheckout={() => {
          setIsThemeModalOpen(false);
          handleOpenCheckout();
        }}
      />

      {/* User Guide & Security Whitepaper Modal */}
      <UserGuideModal
        isOpen={isUserGuideModalOpen}
        onClose={() => setIsUserGuideModalOpen(false)}
        onOpenCheckout={handleOpenCheckout}
      />

      {/* Checkout / In-App Purchase Paywall Modal (StoreKit-only on iOS; excluded in Enterprise Offline) */}
      {!IS_ENTERPRISE_OFFLINE && CheckoutPaywallModal && (
        <CheckoutPaywallModal
          isOpen={isCheckoutModalOpen}
          initialPlan={checkoutPlan}
          onClose={handleCloseCheckoutModal}
          onPaymentSuccess={(plan) => {
            localStorage.setItem('isa_pro_active', 'true');
            setIsProActive(true);
            setShowPostActionOfferToast(false);
            setShowPaywallDismissPoll(false);
            setShowProWelcomeModal(true);
          }}
        />
      )}

      {/* On-The-Go Post-Export Limited-Time Offer Toast & 1-Tap Paywall Dismiss Poll */}
      {!IS_ENTERPRISE_OFFLINE && (
        <>
          <LimitedTimeOfferBanner
            variant="post-action"
            isProActive={isProActive}
            visible={showPostActionOfferToast}
            onDismiss={() => setShowPostActionOfferToast(false)}
            onUpgrade={(plan) => handleOpenCheckout(plan || 'lifetime')}
          />
          <PaywallDismissFeedbackPoll
            isOpen={showPaywallDismissPoll}
            onComplete={() => setShowPaywallDismissPoll(false)}
          />
        </>
      )}

      {/* Password Security Modal (Add / Remove Password) */}
      <PasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
        pdfBytes={docState.fileBytes}
        fileName={docState.fileName}
        initialMode={passwordModalMode}
        isProActive={isProActive}
        onOpenCheckout={handleOpenCheckout}
        onExportSuccess={handleTriggerExportReview}
        onApplyDecryptedPDF={(decryptedBytes) => {
          const unlockedName = docState.fileName
            ? docState.fileName.replace(/\.pdf$/i, '_unlocked.pdf')
            : 'document_unlocked.pdf';
          loadPDFData(decryptedBytes, unlockedName);
        }}
      />

      {/* Compress PDF Modal */}
      <CompressModal
        isOpen={isCompressModalOpen}
        onClose={() => setIsCompressModalOpen(false)}
        pdfBytes={docState.fileBytes}
        fileName={docState.fileName}
        onCompressSuccess={handleTriggerExportReview}
      />

      {/* Offline OCR (Searchable PDF) Modal */}
      {isOcrModalOpen && (
        <OfflineOcrModal
          isOpen={isOcrModalOpen}
          onClose={() => setIsOcrModalOpen(false)}
          pdfBytes={docState.fileBytes}
          fileName={docState.fileName || 'Document.pdf'}
          totalPages={docState.numPages || 1}
          currentPage={currentPage || 1}
          onApplySearchablePdf={(newPdfBytes, newFileName) => {
            loadPDFData(newPdfBytes, newFileName);
            setIsOcrModalOpen(false);
          }}
          onDownloadSearchablePdf={(newPdfBytes, newFileName) => {
            const blob = new Blob([newPdfBytes as any], { type: 'application/pdf' });
            downloadFile({ blob, fileName: newFileName, mimeType: 'application/pdf' });
            handleTriggerExportReview();
          }}
        />
      )}

      {/* Print Preview & Setup Modal */}
      {isPrintPreviewModalOpen && (
        <PrintPreviewModal
          isOpen={isPrintPreviewModalOpen}
          onClose={() => setIsPrintPreviewModalOpen(false)}
          pdfBytes={printPreviewPdfBytes}
          fileName={docState.fileName || 'document.pdf'}
          totalDocPages={docState.numPages}
        />
      )}

      {/* Document Camera Scanner Modal */}
      {isScanModalOpen && (
        <ScanModal
          isOpen={isScanModalOpen}
          onClose={() => setIsScanModalOpen(false)}
          isProActive={isProActive}
          onRequirePro={notifyMonthlyQuotaReached}
          onExportSuccess={handleTriggerExportReview}
          onScanComplete={(pdfBytes, fileName) => {
            loadPDFData(pdfBytes, fileName);
            setCurrentView('editor');
          }}
        />
      )}

      {/* App & Mobile Download Modal (Excluded in Enterprise Offline Build) */}
      {!IS_ENTERPRISE_OFFLINE && AppDownloadModal && (
        <AppDownloadModal
          isOpen={isAppDownloadModalOpen}
          onClose={() => setIsAppDownloadModalOpen(false)}
        />
      )}

      {/* Smart In-App & Web 5-Star Review Modal (Strictly Suppressed on Desktop) */}
      {!IS_ENTERPRISE_OFFLINE && !IS_ELECTRON && typeof window !== 'undefined' && window.location.protocol !== 'file:' && isReviewModalOpen && ReviewModal && (
        <ReviewModal
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
        />
      )}

      {/* Post-Payment Pro Welcome Modal */}
      {showProWelcomeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md bg-slate-900 border border-emerald-500/50 rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden text-slate-100 text-center">
            <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl -z-10" />
            <div className="mx-auto w-14 h-14 bg-gradient-to-tr from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-emerald-500/20">
              <CheckCircle2 className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-xl font-extrabold text-white">Welcome to ISASecuredPDF Pro!</h3>
            <p className="text-xs text-slate-300 my-3 leading-relaxed">
              Your payment was verified successfully. All Pro features, advanced stamps, password encryption, and unlimited batch processing are now 100% unlocked on your device.
            </p>
            <button
              onClick={() => setShowProWelcomeModal(false)}
              className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition active:scale-95"
            >
              Start Using Pro Features →
            </button>
          </div>
        </div>
      )}

      {/* Soft Paywall Notice Card (Shown when Free 3-doc/month limit is reached) */}
      {!IS_ENTERPRISE_OFFLINE && showQuotaNoticeModal && (
        <QuotaNoticeModal
          isOpen={showQuotaNoticeModal}
          onClose={() => setShowQuotaNoticeModal(false)}
          onUpgrade={() => {
            setShowQuotaNoticeModal(false);
            handleOpenCheckout('annual');
          }}
        />
      )}

      {/* 7-Day Free Trial Expired Notification Modal */}
      {showTrialExpiredModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md bg-slate-900 border border-emerald-500/50 rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden text-slate-100 text-center">
            <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl -z-10" />
            <div className="mx-auto w-14 h-14 bg-gradient-to-tr from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-emerald-500/20">
              <Zap className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-xl font-extrabold text-white">Your 7-Day Free Trial Ended</h3>
            <p className="text-xs text-slate-300 my-2 leading-relaxed">
              Your trial period has concluded. Upgrade to continue using unlimited PDF compression, password protection, and commercial legal templates without interruption.
            </p>

            {/* Main Hero Action: Yearly Subscription */}
            <button
              onClick={() => {
                setShowTrialExpiredModal(false);
                handleOpenCheckout('annual');
              }}
              className="w-full mt-4 p-4 bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 text-slate-950 rounded-2xl shadow-xl transition transform active:scale-95 text-left group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider bg-slate-950 text-emerald-400 px-2 py-0.5 rounded-full">
                  Recommended
                </span>
              </div>
              <div className="text-sm font-extrabold text-slate-950 mt-1.5 flex items-center justify-between">
                <span>Get Yearly Access →</span>
              </div>
              <div className="text-[10px] text-slate-900/90 font-medium mt-0.5">
                Best value over monthly plan
              </div>
            </button>

            {/* Secondary Options Grid */}
            <div className="grid grid-cols-2 gap-2.5 mt-3">
              <button
                onClick={() => {
                  setShowTrialExpiredModal(false);
                  handleOpenCheckout('monthly');
                }}
                className="p-3 bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl text-left transition"
              >
                <div className="text-[10px] text-slate-400 font-semibold">Pro Monthly</div>
                <div className="text-xs font-bold text-white">Monthly Pass</div>
              </button>

              <button
                onClick={() => {
                  setShowTrialExpiredModal(false);
                  handleOpenCheckout('lifetime');
                }}
                className="p-3 bg-purple-950/40 hover:bg-purple-900/50 border border-purple-500/40 text-purple-200 rounded-xl text-left transition"
              >
                <div className="flex items-center justify-between text-[10px] text-purple-300 font-semibold">
                  <span>Lifetime VIP</span>
                  <span className="text-[9px] bg-purple-500/20 px-1 rounded font-extrabold">VIP</span>
                </div>
                <div className="text-xs font-bold text-purple-200">
                  Lifetime Access
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Password-Protected Document Prompt Modal */}
      {passwordPromptDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md bg-slate-900 border border-cyan-500/40 rounded-3xl p-6 sm:p-7 shadow-2xl overflow-hidden text-slate-100 text-center">
            {/* Glow backdrop */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl -z-10" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl -z-10" />

            <button
              onClick={() => {
                setPasswordPromptDoc(null);
                setPasswordInput('');
              }}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mx-auto w-14 h-14 bg-gradient-to-tr from-amber-400 to-amber-600 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-500/20 text-slate-950 mb-3">
              <Lock className="w-7 h-7 text-slate-950 stroke-[2]" />
            </div>

            <h3 className="text-lg font-extrabold text-white">Password Protected PDF</h3>
            <p className="text-xs text-slate-300 mt-1 mb-4 truncate px-2">
              Enter password to unlock and open <span className="font-semibold text-cyan-300">"{passwordPromptDoc.fileName}"</span>
            </p>

            {passwordPromptDoc.error && (
              <div className="mb-3 px-3 py-2 bg-rose-500/20 border border-rose-500/40 rounded-xl text-rose-300 text-xs font-semibold">
                {passwordPromptDoc.error}
              </div>
            )}

            <form onSubmit={handleUnlockPasswordDoc} className="space-y-4">
              <div className="relative text-left">
                <input
                  type={showPasswordText ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter document password..."
                  autoFocus
                  required
                  className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-400 text-white text-xs rounded-xl py-3 px-4 pr-11 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswordText(!showPasswordText)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                  tabIndex={-1}
                >
                  {showPasswordText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPasswordPromptDoc(null);
                    setPasswordInput('');
                  }}
                  className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl border border-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!passwordInput.trim()}
                  className="py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-cyan-500/25 transition active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-1.5"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Unlock & Open</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {IS_ENTERPRISE_OFFLINE && <EnterpriseLicenseGate />}
    </div>
    </Suspense>
  );
};
