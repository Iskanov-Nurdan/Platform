import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cx } from "./cx";

const control =
  "w-full rounded-ctl border border-paper-deep bg-white px-3 text-[15px] text-ink placeholder:text-graphite-light focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 disabled:bg-paper-tint aria-[invalid=true]:border-margin";

interface WrapProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  id: string;
  children: ReactNode;
}

function Wrap({ label, hint, error, required, id, children }: WrapProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
          {required && <span className="ml-0.5 text-margin" aria-hidden>*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-margin">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-graphite">{hint}</p>
      ) : null}
    </div>
  );
}

type Common = { label?: ReactNode; hint?: ReactNode; error?: ReactNode };

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Common>(function Input(
  { label, hint, error, className, id, required, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Wrap label={label} hint={hint} error={error} required={required} id={fid}>
      <input
        ref={ref}
        id={fid}
        required={required}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined}
        className={cx(control, "h-10", className)}
        {...rest}
      />
    </Wrap>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Common>(function Textarea(
  { label, hint, error, className, id, required, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Wrap label={label} hint={hint} error={error} required={required} id={fid}>
      <textarea
        ref={ref}
        id={fid}
        required={required}
        aria-invalid={!!error || undefined}
        className={cx(control, "min-h-[88px] py-2 leading-relaxed", className)}
        {...rest}
      />
    </Wrap>
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Common>(function Select(
  { label, hint, error, className, id, required, children, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Wrap label={label} hint={hint} error={error} required={required} id={fid}>
      <select
        ref={ref}
        id={fid}
        required={required}
        aria-invalid={!!error || undefined}
        className={cx(control, "h-10 pr-8", className)}
        {...rest}
      >
        {children}
      </select>
    </Wrap>
  );
});
