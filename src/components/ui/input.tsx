import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export const controlClass =
  "w-full min-w-0 rounded-md border border-border-strong bg-surface px-3 text-base text-fg shadow-xs placeholder:text-fg-4 transition-[border-color,box-shadow] duration-150 outline-none hover:border-fg-4/60 focus-visible:border-accent focus-visible:shadow-[0_0_0_3px_var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-bad aria-[invalid=true]:focus-visible:shadow-[0_0_0_3px_color-mix(in_oklab,var(--bad)_30%,transparent)]";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(controlClass, "h-9 pointer-coarse:h-11", className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(controlClass, "min-h-20 py-2", className)} {...props} />;
});

// PasswordInput: a password field with a button that shows what was typed,
// for logging in and for choosing a new password (sign-up, a reset, Account).
export function PasswordInput({ id, value, onChange, autoComplete, autoFocus }: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  autoFocus?: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative flex items-center">
      <Input id={id} type={shown ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)}
        required autoFocus={autoFocus} spellCheck={false} className="pr-11" />
      <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}
        className="absolute right-1.5 flex size-7 items-center justify-center rounded-md text-fg-3 hover:bg-surface-2 hover:text-fg pointer-coarse:size-9 [&_svg]:size-4">
        {shown ? <EyeOff /> : <Eye />}
      </button>
    </div>
  );
}

// Field: a label, an optional hint, the control and its error, in one column.
export function Field({ label, hint, error, htmlFor, children, className, optional }: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
  optional?: boolean;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-fg">
        {label}
        {optional && <span className="ml-1.5 font-normal text-fg-3">Optional</span>}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-bad-fg" role="alert">{error}</p>
      ) : (
        hint && <p className="text-sm text-fg-3">{hint}</p>
      )}
    </div>
  );
}

// InputAffix: an input with a fixed prefix or suffix, such as a unit.
export function InputAffix({ suffix, prefix, children }: { suffix?: ReactNode; prefix?: ReactNode; children: ReactNode }) {
  return (
    <div className="relative flex items-center">
      {prefix && <span className="pointer-events-none absolute left-3 text-sm text-fg-3">{prefix}</span>}
      {children}
      {suffix && <span className="pointer-events-none absolute right-3 text-sm text-fg-3">{suffix}</span>}
    </div>
  );
}
