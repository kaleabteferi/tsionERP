import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, XCircle, Info } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

const MAX_VISIBLE = 4;
const AUTO_DISMISS_MS = 3500;

const TYPE_CLASSES: Record<ToastType, string> = {
  success: 'bg-success-bg text-success-text border-success-border',
  error: 'bg-danger-bg text-danger-text border-danger-border',
  info: 'bg-info-bg text-info-text border-info-border',
};

const TYPE_ICONS: Record<ToastType, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
};

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const toast = useCallback((message: string, type: ToastType = 'info') => {
    const id = nextId.current++;
    setItems((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, AUTO_DISMISS_MS);
  }, []);

  const visible = items.slice(-MAX_VISIBLE);
  const overflowCount = items.length - visible.length;

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {createPortal(
        <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 items-end">
          {overflowCount > 0 && (
            <div className="text-[11px] text-text-secondary bg-bg-primary border border-border-secondary rounded-md px-2 py-1">
              +{overflowCount} more
            </div>
          )}
          {visible.map((t) => {
            const Icon = TYPE_ICONS[t.type];
            return (
              <div
                key={t.id}
                role="status"
                className={`flex items-center gap-2.5 px-3.5 py-3 rounded-md border text-[13px] font-medium shadow-md max-w-sm ${TYPE_CLASSES[t.type]}`}
              >
                <Icon size={15} className="shrink-0" />
                {t.message}
              </div>
            );
          })}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
