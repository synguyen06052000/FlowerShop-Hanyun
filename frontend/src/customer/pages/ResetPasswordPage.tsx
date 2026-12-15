import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import Field from "@/customer/components/Field";
import { btnPrimary, card, field } from "@/customer/styles";
import { confirmPasswordReset, messageOf } from "@/shared/auth/api";

const Shell = ({ children }: { children: React.ReactNode }) => (
  <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
    <div className={`${card} flex flex-col gap-4`}>{children}</div>
  </div>
);

const askAgain = (
  <Link to="/dang-nhap" className="text-sm text-link underline">
    Xin liên kết mới
  </Link>
);

export default function ResetPasswordPage() {
  const token = useSearchParams()[0].get("token");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<{ next?: string; again?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <Shell>
        <h1 className="font-heading text-2xl font-semibold">Liên kết không hợp lệ</h1>
        <p className="text-sm text-muted-foreground">Liên kết đặt lại mật khẩu bị thiếu hoặc đã sai.</p>
        {askAgain}
      </Shell>
    );
  }

  if (done) {
    return (
      <Shell>
        <h1 className="font-heading text-2xl font-semibold">Đặt lại mật khẩu</h1>
        <p role="status" className="text-sm">Đã đặt mật khẩu mới thành công! Bạn có thể đăng nhập ngay.</p>
        <Link to="/dang-nhap" className={btnPrimary}>Đăng nhập</Link>
      </Shell>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = {
      next: next.length >= 8 ? undefined : "Mật khẩu tối thiểu 8 ký tự.",
      again: again === next ? undefined : "Hai mật khẩu chưa trùng khớp.",
    };
    setErrors(found);
    if (found.next || found.again) return;
    setBusy(true);
    setFailure(null);
    try {
      await confirmPasswordReset(token!, next);
      setDone(true);
    } catch (e) {
      setFailure(messageOf(e, "Chưa đặt lại được mật khẩu, vui lòng thử lại."));
      setBusy(false);
    }
  }

  return (
    <Shell>
      <h1 className="font-heading text-2xl font-semibold">Đặt mật khẩu mới</h1>
      <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
        <Field name="next" label="Mật khẩu mới (tối thiểu 8 ký tự)" error={errors.next}>
          <input id="next" type="password" className={field} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </Field>
        <Field name="again" label="Nhập lại mật khẩu mới" error={errors.again}>
          <input id="again" type="password" className={field} value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
        </Field>
        {failure && (
          <div className="flex flex-col gap-1">
            <p role="alert" className="text-sm text-destructive">{failure}</p>
            {askAgain}
          </div>
        )}
        <button type="submit" disabled={busy} className={btnPrimary}>Lưu mật khẩu mới</button>
      </form>
    </Shell>
  );
}
