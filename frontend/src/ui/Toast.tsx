import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Kind = "success" | "error" | "info";
interface ToastItem { id: number; kind: Kind; text: string }

const Ctx = createContext<{ show: (t: { kind?: Kind; text: string }) => void }>({ show: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const show = useCallback(({ kind = "info", text }: { kind?: Kind; text: string }) => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs, { id, kind, text }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 4500);
  }, []);
  const icon = { success: CheckCircle2, error: AlertCircle, info: Info };
  const tone = { success: "border-l-leaf", error: "border-l-margin", info: "border-l-ink" };
  return (
    <Ctx.Provider value={{ show }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] right-4 z-[60] md:bottom-4 flex w-[min(92vw,380px)] flex-col gap-2">
        {items.map((it) => {
          const Icon = icon[it.kind];
          return (
            <div key={it.id} role={it.kind === "error" ? "alert" : "status"} className={`pointer-events-auto flex items-start gap-2 rounded-ctl border border-paper-deep border-l-4 bg-white px-4 py-3 text-sm text-ink shadow-[0_8px_24px_-12px_rgba(15,23,42,0.3)] ${tone[it.kind]}`}>
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{it.text}</span>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
