import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FaRobot, FaTimes, FaPaperPlane, FaTrashAlt, FaMagic, FaCamera, FaExchangeAlt } from 'react-icons/fa';
import { toast } from 'react-toastify';
import { copilotChat, copilotAnalyzeSetup, copilotConfirmCart, errMsg } from '../services/api';
import { useShop } from '../context/ShopContext';
import { availableStock } from '../utils/helpers';
import CopilotMessage from './CopilotMessage';

const SUGGESTED_STARTERS = [
  'Help me find the best products for college.',
  'Build a gaming setup within my budget.',
  'Compare two products for me.',
  'Suggest accessories for my new laptop.',
  'Find the best value-for-money products.',
];

const WELCOME_MSG = {
  id: 'welcome',
  role: 'assistant',
  content: 'Hi! I am your Shop-Mate AI Copilot. Tell me your shopping goal, budget in ₹, or upload a photo of your desk/setup to get personalized product upgrades.',
};

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function openAICopilot(prompt = '') {
  window.dispatchEvent(new CustomEvent('shopmate:open-copilot', { detail: { prompt } }));
}

export default function AICopilot() {
  const { addToCart } = useShop();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [analyzingSetup, setAnalyzingSetup] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null); // { file, previewUrl }
  const [messages, setMessages] = useState([WELCOME_MSG]);
  const [contextProductIds, setContextProductIds] = useState([]);
  const [visualContext, setVisualContext] = useState(null);
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const objectUrlsRef = useRef([]);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy, selectedImage, open]);

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const sendMessageRef = useRef(null);

  const clearPendingImage = (revoke = true) => {
    if (selectedImage?.previewUrl && revoke) {
      URL.revokeObjectURL(selectedImage.previewUrl);
    }
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImageFile = (file) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast.error('Please upload a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Image must be 5 MB or smaller.');
      return;
    }
    if (selectedImage?.previewUrl) URL.revokeObjectURL(selectedImage.previewUrl);
    const previewUrl = URL.createObjectURL(file);
    objectUrlsRef.current.push(previewUrl);
    setSelectedImage({ file, previewUrl });
  };

  const analyzeAttachedSetup = async (optionalPrompt = '') => {
    if (!selectedImage || busy) return;
    const promptText = String(optionalPrompt || input).trim() || 'Analyze my setup and suggest improvements.';
    const previewUrl = selectedImage.previewUrl;
    const file = selectedImage.file;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: promptText,
      imagePreview: previewUrl,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    clearPendingImage(false);
    setBusy(true);
    setAnalyzingSetup(true);
    setUploadPct(0);

    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('message', promptText);

      const res = await copilotAnalyzeSetup(fd, (evt) => {
        if (evt.total) setUploadPct(Math.round((evt.loaded / evt.total) * 100));
      });

      if (res.visualAnalysis) setVisualContext(res.visualAnalysis);
      const shownIds = (res.products || []).map((p) => p._id).filter(Boolean);
      if (shownIds.length > 0) {
        setContextProductIds((prev) => [...new Set([...shownIds, ...prev])].slice(0, 12));
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          visualAnalysis: res.visualAnalysis || null,
          products: res.products || [],
          bundle: res.bundle || null,
        },
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `Could not analyze that setup photo (${errMsg(e)}). Please try another image or describe your setup in text.`,
          error: true,
        },
      ]);
    } finally {
      setBusy(false);
      setAnalyzingSetup(false);
      setUploadPct(0);
    }
  };

  const sendMessage = async (text) => {
    if (selectedImage) {
      return analyzeAttachedSetup(text);
    }

    const trimmed = String(text || '').trim();
    if (!trimmed || busy) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: trimmed };
    const nextHistory = [...messages, userMsg]
      .filter((m) => m.id !== 'welcome' && !m.error)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);

    try {
      const res = await copilotChat({
        message: trimmed,
        history: nextHistory.slice(0, -1),
        contextProductIds,
        visualContext,
      });

      const shownIds = (res.products || []).map((p) => p._id).filter(Boolean);
      if (res.pendingCartAction?.product?._id) shownIds.unshift(res.pendingCartAction.product._id);
      if (shownIds.length > 0) {
        setContextProductIds((prev) => [...new Set([...shownIds, ...prev])].slice(0, 12));
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          products: res.products || [],
          comparison: res.comparison || null,
          bundle: res.bundle || null,
          pendingCartAction: res.pendingCartAction || null,
          cartStatus: res.pendingCartAction ? 'pending' : null,
        },
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `Sorry, I couldn't process that right now (${errMsg(e)}). Please try again.`,
          error: true,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };
  sendMessageRef.current = sendMessage;

  useEffect(() => {
    const onOpen = (e) => {
      setOpen(true);
      const p = e?.detail?.prompt;
      if (p) {
        setTimeout(() => sendMessageRef.current?.(p), 120);
      }
    };
    window.addEventListener('shopmate:open-copilot', onOpen);
    return () => window.removeEventListener('shopmate:open-copilot', onOpen);
  }, []);

  const handleRequestCart = (product) => {
    const avail = availableStock(product);
    if (avail < 1) return toast.error('This product is out of stock');

    setMessages((prev) => [
      ...prev,
      {
        id: `cart-${Date.now()}`,
        role: 'assistant',
        content: `Please confirm adding ${product.name} to your cart:`,
        pendingCartAction: {
          product,
          qty: 1,
          unitPrice: product.finalPrice ?? product.price,
          lineTotal: product.finalPrice ?? product.price,
          availableStock: avail,
        },
        cartStatus: 'pending',
      },
    ]);
  };

  const handleConfirmCart = async (msgId, product, qty) => {
    try {
      const verified = await copilotConfirmCart({ productId: product._id, qty });
      addToCart(verified.product, verified.qty);
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, cartStatus: 'confirmed' } : m)));
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const handleCancelCart = (msgId) => {
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, cartStatus: 'cancelled' } : m)));
  };

  const clearChat = () => {
    clearPendingImage(true);
    objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    objectUrlsRef.current = [];
    setMessages([WELCOME_MSG]);
    setContextProductIds([]);
    setVisualContext(null);
  };

  const showStarters = messages.length <= 1;

  return (
    <>
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setOpen(true)}
            aria-label="Open AI Shopping Copilot"
            className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-xl shadow-brand-600/30 transition hover:bg-brand-700 dark:bg-violetAccent-600 dark:shadow-violetAccent-600/30 dark:hover:bg-violetAccent-500"
          >
            <FaMagic className="text-sm" />
            <span className="hidden sm:inline">AI Copilot</span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!dragging) setDragging(true);
              }}
              onDragLeave={(e) => {
                if (e.currentTarget === e.target) setDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer?.files?.[0];
                if (file) handleImageFile(file);
              }}
              aria-label="Shop-Mate AI Shopping Copilot"
              className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-dark-border dark:bg-dark-surface sm:w-[440px]"
            >
              {dragging && (
                <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-brand-600/15 p-6 text-center backdrop-blur-[2px] dark:bg-violetAccent-600/20">
                  <div className="rounded-2xl border-2 border-dashed border-brand-600 bg-white/95 px-6 py-5 shadow-lg dark:border-violetAccent-500 dark:bg-dark-card">
                    <FaCamera className="mx-auto text-2xl text-brand-600 dark:text-violet-400" />
                    <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">Drop setup photo to analyze</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">JPG, PNG or WEBP up to 5 MB</p>
                  </div>
                </div>
              )}

              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-200 bg-brand-600 px-4 py-3 text-white dark:border-dark-border dark:bg-dark-card">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                    <FaRobot />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold leading-tight">Shop-Mate AI Copilot</h2>
                    <p className="text-[11px] text-white/80">Shopping, bundles &amp; visual setup assistant</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={clearChat}
                    title="Clear conversation"
                    aria-label="Clear conversation"
                    className="rounded-lg p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
                  >
                    <FaTrashAlt className="text-xs" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    title="Close Copilot"
                    aria-label="Close Copilot"
                    className="rounded-lg p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
                  >
                    <FaTimes />
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {messages.map((m) => (
                  <CopilotMessage
                    key={m.id}
                    msg={m}
                    onRequestCart={handleRequestCart}
                    onConfirmCart={handleConfirmCart}
                    onCancelCart={handleCancelCart}
                    onViewDetails={() => {
                      if (window.innerWidth < 640) setOpen(false);
                    }}
                  />
                ))}

                {showStarters && (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Try asking or upload a setup photo
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SUGGESTED_STARTERS.map((starter) => (
                        <button
                          key={starter}
                          type="button"
                          onClick={() => sendMessage(starter)}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 dark:border-dark-border dark:bg-dark-card dark:text-slate-200 dark:hover:border-violetAccent-500 dark:hover:bg-violetAccent-600/15"
                        >
                          {starter}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {busy && (
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-brand-700 dark:bg-dark-card dark:text-violet-400">
                      <FaRobot />
                    </div>
                    <div className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-slate-100 px-3 py-2 dark:border-dark-border dark:bg-dark-card">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.3s] dark:bg-violetAccent-500" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.15s] dark:bg-violetAccent-500" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-600 dark:bg-violetAccent-500" />
                      <span className="ml-1.5">
                        {analyzingSetup
                          ? (uploadPct < 100 ? `Uploading photo (${uploadPct}%)…` : 'Analyzing your setup…')
                          : 'Thinking…'}
                      </span>
                    </div>
                  </div>
                )}

                <div ref={bottomRef} />
              </div>

              {/* Pending Image Preview */}
              {selectedImage && (
                <div className="border-t border-slate-200 bg-slate-50 px-3 py-2 dark:border-dark-border dark:bg-dark-card">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={selectedImage.previewUrl}
                      alt="Selected setup preview"
                      className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-dark-border"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {selectedImage.file.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {(selectedImage.file.size / 1024).toFixed(0)} KB · Ready for visual analysis
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="Replace image"
                        aria-label="Replace image"
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-dark-border dark:bg-dark-surface dark:text-slate-200"
                      >
                        <FaExchangeAlt />
                      </button>
                      <button
                        type="button"
                        onClick={() => clearPendingImage(true)}
                        title="Remove image"
                        aria-label="Remove image"
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:border-dark-border dark:bg-dark-surface dark:text-red-400"
                      >
                        <FaTimes />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => analyzeAttachedSetup()}
                        className="rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-700 disabled:opacity-50 dark:bg-violetAccent-600 dark:hover:bg-violetAccent-500"
                      >
                        Analyze Setup
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(input);
                }}
                className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-dark-border dark:bg-dark-surface"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    handleImageFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  title="Upload setup photo (JPG, PNG, WEBP)"
                  aria-label="Upload setup photo"
                  className="btn-outline shrink-0 !px-3 disabled:opacity-50"
                >
                  <FaCamera className="text-sm" />
                </button>
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={busy}
                  placeholder={selectedImage ? 'Optional note (e.g. under ₹5,000)…' : 'Ask or upload a setup photo…'}
                  className="input flex-1"
                />
                <button
                  type="submit"
                  disabled={busy || (!input.trim() && !selectedImage)}
                  aria-label="Send message"
                  className="btn-primary shrink-0 !px-3.5"
                >
                  <FaPaperPlane className="text-xs" />
                </button>
              </form>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
