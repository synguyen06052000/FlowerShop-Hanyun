import type { ReactNode } from "react";

type Props = {
  name: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  /** ô không phải input thật (nút chọn ngày) thì nhãn gắn bằng aria-labelledby */
  labelOnly?: boolean;
  className?: string;
  children: ReactNode;
};

/** Nhãn, ô nhập và thông báo lỗi của form đặt hàng. */
export default function Field({ name, label, error, hint, optional, labelOnly, className, children }: Props) {
  return (
    <div className={`flex flex-col gap-1 ${className ?? ""}`}>
      <label id={`${name}-label`} htmlFor={labelOnly ? undefined : name} className="text-xs font-medium">
        {label} {!optional && <span className="text-destructive" aria-hidden>*</span>}
      </label>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      {error && (
        <span id={`${name}-error`} className="text-xs text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
