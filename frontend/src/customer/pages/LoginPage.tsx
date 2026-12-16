import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import Field from "@/customer/components/Field";
import SiteFooter from "@/customer/layout/SiteFooter";
import { btnAccent, btnOutline, container, field } from "@/customer/styles";
import { ApiError } from "@/shared/api/client";
import { login, messageOf, register, requestPasswordReset, type CurrentUser } from "@/shared/auth/api";
import { startGoogleLogin } from "@/shared/auth/googleLogin";
import { safeReturnTo } from "@/shared/auth/returnTo";
import { ME_KEY } from "@/shared/auth/useCurrentUser";
import { pushFavorites } from "@/shared/favorites/pushFavorites";

type Tab = "login" | "register" | "forgot";
const TABS: { id: Tab; label: string }[] = [
  { id: "login", label: "Đăng nhập" },
  { id: "register", label: "Tạo tài khoản" },
  { id: "forgot", label: "Quên mật khẩu" },
];

export default function LoginPage() {
  const [params] = useSearchParams();
  const returnTo = safeReturnTo(params.get("returnTo"));
  const [tab, setTab] = useState<Tab>("login");
  const [notice, setNotice] = useState<string | null>(params.get("loi") === "google" ? "Đăng nhập bằng Google chưa thành công, vui lòng thử lại." : null);

  function switchTab(next: Tab) {
    setTab(next);
    setNotice(null);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className={`${container} flex flex-wrap justify-between gap-2 py-6 text-xs font-medium`}>
        <Link to="/" className="text-link">← Quay lại trang chủ Hanyun</Link>
        <Link to="/tra-cuu" className="text-muted-foreground hover:text-link">Tra cứu đơn không cần đăng nhập</Link>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-6">
        <div className="grid w-full max-w-4xl overflow-hidden rounded-xl border border-border bg-card md:grid-cols-[5fr_7fr]">
          <div className="hidden flex-col border-r border-border bg-background md:flex">
            <img src="/images/hero_pastel_peony.jpg" alt="" className="min-h-0 w-full flex-1 object-cover" />
            <div className="flex flex-col gap-2 p-6">
              <div className="flex items-center gap-2">
                <img src="/images/hanyun_flower_logo.jpg" alt="" className="size-8 rounded-full border border-border object-cover" />
                <span className="font-heading text-lg font-semibold">Hanyun</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Đặt trước từng bó hoa tươi theo giờ hẹn — lưu mẫu yêu thích, lời nhắn thiệp và theo dõi trạng thái giao hoa dễ dàng.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-4 p-6">
            <nav aria-label="Khu đăng nhập" className="flex w-fit gap-1 rounded-full border border-border p-1 text-xs font-medium">
              <span className="rounded-full bg-primary px-3 py-1">Khách hàng</span>
              <Link to="/admin/dang-nhap" className="px-3 py-1 text-muted-foreground hover:text-link">Quản trị (/admin)</Link>
            </nav>
            <div className="flex flex-col gap-1">
              <h1 className="font-heading text-3xl font-semibold">Chào mừng trở lại</h1>
              <p className="text-sm text-muted-foreground">Đăng nhập để xem lịch sử đơn hoa và lưu mẫu yêu thích.</p>
            </div>
            <div role="tablist" aria-label="Tài khoản" className="flex gap-4 border-b border-border text-sm font-medium">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={tab === item.id}
                  onClick={() => switchTab(item.id)}
                  className={`-mb-px border-b-2 py-2 ${tab === item.id ? "border-link text-link" : "border-transparent text-muted-foreground"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>

        {notice && (
          <p role="alert" className="text-sm text-destructive">
            {notice}
          </p>
        )}

        {tab === "login" && <LoginForm returnTo={returnTo} onForgot={() => switchTab("forgot")} />}
        {tab === "register" && <RegisterForm returnTo={returnTo} />}
        {tab === "forgot" && <ForgotForm />}

        {tab !== "forgot" && (
          <>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              hoặc
              <span className="h-px flex-1 bg-border" />
            </div>
            <button type="button" className={btnOutline} onClick={() => startGoogleLogin(returnTo)}>
              Tiếp tục với Google
            </button>
          </>
        )}
          </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}

/** Sau khi vào được tài khoản: nhớ người dùng cho header, gửi yêu thích lên, rồi về trang đích. */
function useFinishSignIn(returnTo: string) {
  const client = useQueryClient();
  const navigate = useNavigate();
  return async (user: CurrentUser) => {
    client.setQueryData(ME_KEY, user);
    await pushFavorites();
    void navigate(returnTo, { replace: true });
  };
}

function useSubmit(action: () => Promise<void>, failure: string) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function run() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(messageOf(e, failure));
      setBusy(false);
    }
  }
  return { error, busy, run };
}

const FormError = ({ message }: { message: string | null }) =>
  message ? (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;

function LoginForm({ returnTo, onForgot }: { returnTo: string; onForgot: () => void }) {
  const finish = useFinishSignIn(returnTo);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [shown, setShown] = useState(false);
  const { error, busy, run } = useSubmit(async () => finish(await login(email.trim(), password)), "Chưa đăng nhập được, vui lòng thử lại.");

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = { email: email.trim() ? undefined : "Nhập email.", password: password ? undefined : "Nhập mật khẩu." };
    setErrors(next);
    if (!next.email && !next.password) void run();
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Field name="email" label="Email" error={errors.email}>
        <input id="email" type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </Field>
      <Field name="password" label="Mật khẩu" error={errors.password}>
        <div className="relative">
          <input id="password" type={shown ? "text" : "password"} className={`${field} w-full pr-10`} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          <button type="button" aria-label={shown ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={() => setShown(!shown)} className="absolute inset-y-0 right-3 text-muted-foreground">
            {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        </div>
      </Field>
      <button type="button" onClick={onForgot} className="w-fit text-xs text-link underline">Quên mật khẩu?</button>
      <FormError message={error} />
      <button type="submit" disabled={busy} className={btnAccent}>Đăng nhập</button>
    </form>
  );
}

function RegisterForm({ returnTo }: { returnTo: string }) {
  const finish = useFinishSignIn(returnTo);
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });
  const { error, busy, run } = useSubmit(
    async () => finish(await register({ ...form, fullName: form.fullName.trim(), phone: form.phone.trim(), email: form.email.trim() })),
    "Chưa tạo được tài khoản, vui lòng kiểm tra lại thông tin.",
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = {
      fullName: form.fullName.trim() ? undefined : "Nhập họ và tên.",
      phone: form.phone.trim() ? undefined : "Nhập số điện thoại.",
      email: form.email.includes("@") ? undefined : "Nhập email hợp lệ.",
      password: form.password.length >= 8 ? undefined : "Mật khẩu tối thiểu 8 ký tự.",
    };
    setErrors(next);
    if (Object.values(next).every((value) => !value)) void run();
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Field name="fullName" label="Họ và tên" error={errors.fullName}>
        <input id="fullName" className={field} value={form.fullName} onChange={set("fullName")} autoComplete="name" />
      </Field>
      <Field name="phone" label="Số điện thoại" error={errors.phone}>
        <input id="phone" type="tel" className={field} value={form.phone} onChange={set("phone")} autoComplete="tel" />
      </Field>
      <Field name="email" label="Email" error={errors.email}>
        <input id="email" type="email" className={field} value={form.email} onChange={set("email")} autoComplete="email" />
      </Field>
      <Field name="password" label="Mật khẩu (tối thiểu 8 ký tự)" error={errors.password}>
        <input id="password" type="password" className={field} value={form.password} onChange={set("password")} autoComplete="new-password" />
      </Field>
      <FormError message={error} />
      <button type="submit" disabled={busy} className={btnAccent}>Đăng ký tài khoản</button>
    </form>
  );
}

function ForgotForm() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string>();
  const [sent, setSent] = useState(false);
  const { error, busy, run } = useSubmit(async () => {
    try {
      await requestPasswordReset(email.trim());
    } catch (e) {
      // Lỗi 4xx cũng báo như đã gửi, để không lộ email nào có tài khoản.
      if (!(e instanceof ApiError && e.status < 500)) throw e;
    }
    setSent(true);
  }, "Chưa gửi được, vui lòng thử lại sau ít phút.");

  function submit(event: FormEvent) {
    event.preventDefault();
    const bad = email.includes("@") ? undefined : "Nhập email đã đăng ký.";
    setFieldError(bad);
    if (!bad) void run();
  }

  if (sent) {
    return <p role="status" className="text-sm">Nếu email này đã đăng ký, liên kết đặt lại mật khẩu đã được gửi. Hãy kiểm tra hộp thư (kể cả thư rác).</p>;
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Field name="email" label="Email đã đăng ký" error={fieldError}>
        <input id="email" type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </Field>
      <FormError message={error} />
      <button type="submit" disabled={busy} className={btnAccent}>Gửi liên kết đặt lại mật khẩu</button>
    </form>
  );
}
