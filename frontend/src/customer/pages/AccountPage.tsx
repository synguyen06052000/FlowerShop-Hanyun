import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router";
import Field from "@/customer/components/Field";
import { btnOutline, btnPrimary, card, container, field } from "@/customer/styles";
import { changePassword, messageOf, updateProfile, type CurrentUser } from "@/shared/auth/api";
import { ME_KEY, useCurrentUser } from "@/shared/auth/useCurrentUser";
import { formatVnd } from "@/shared/format";
import { getMyOrders } from "@/shared/orders/api";
import { statusLabel } from "@/shared/orders/status";

export default function AccountPage() {
  const me = useCurrentUser();
  // Đăng xuất ngay tại trang này thì về trang chủ; chưa từng đăng nhập thì mới đưa tới form đăng nhập.
  const wasSignedIn = useRef(false);
  if (me.data) wasSignedIn.current = true;
  if (me.isPending) return <p className={`${container} py-10 text-sm text-muted-foreground`}>Đang tải…</p>;
  if (me.isError) return <p role="alert" className={`${container} py-10 text-sm text-destructive`}>Chưa tải được tài khoản, vui lòng tải lại trang.</p>;
  if (!me.data && wasSignedIn.current) return <Navigate to="/" replace />;
  if (!me.data) return <Navigate to={`/dang-nhap?returnTo=${encodeURIComponent("/tai-khoan")}`} replace />;
  return <Account user={me.data} />;
}

function Account({ user }: { user: CurrentUser }) {
  const orders = useQuery({ queryKey: ["my-orders"], queryFn: getMyOrders });
  return (
    <div className={`${container} flex flex-col gap-6 py-8`}>
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-3xl font-semibold">Tài khoản của bạn</h1>
        <p className="text-sm text-muted-foreground">Quản lý thông tin cá nhân, đổi mật khẩu và xem lịch sử đặt hoa.</p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Profile user={user} orderCount={orders.data?.length} />
          <PasswordForm />
        </div>
        <section aria-label="Lịch sử đơn hàng" className={`${card} flex flex-col gap-3`}>
          <h2 className="text-base font-semibold">Lịch sử đơn hàng</h2>
          {orders.isPending && <p className="text-sm text-muted-foreground">Đang tải…</p>}
          {orders.isError && <p role="alert" className="text-sm text-destructive">Chưa tải được lịch sử đơn.</p>}
          {orders.data?.length === 0 && (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-muted-foreground">Bạn chưa có đơn nào.</p>
              <Link to="/mau-hoa" className={btnPrimary}>Chọn mẫu hoa</Link>
            </div>
          )}
          <ul className="flex flex-col gap-3">
            {orders.data?.map((order) => (
              <li key={order.token} className="flex flex-col gap-1 rounded-lg bg-muted p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold">#{order.code}</span>
                  <span className="rounded-full bg-card px-2 py-0.5 text-xs font-medium">{statusLabel(order.status)}</span>
                </div>
                <span className="text-muted-foreground">
                  Giao {order.delivery.date.split("-").reverse().join("/")} ({order.delivery.time}) • Tổng {formatVnd(order.totals.total)}
                </span>
                <Link to={`/don-hang/${order.token}`} className="w-fit text-link underline">Xem chi tiết →</Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Profile({ user, orderCount }: { user: CurrentUser; orderCount?: number }) {
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const save = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      client.setQueryData(ME_KEY, updated);
      setEditing(false);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = { name: name.trim() ? undefined : "Nhập họ và tên.", phone: phone.trim() ? undefined : "Nhập số điện thoại." };
    setErrors(found);
    if (found.name || found.phone || save.isPending) return;
    const changes = {
      ...(name.trim() !== user.fullName && { fullName: name.trim() }),
      ...(phone.trim() !== (user.phone ?? "") && { phone: phone.trim() }),
    };
    if (Object.keys(changes).length === 0) setEditing(false);
    else save.mutate(changes);
  }

  return (
    <section aria-label="Hồ sơ" className={`${card} flex flex-col gap-4`}>
      <div className="flex flex-col gap-1 text-sm">
        <span className="text-lg font-semibold">{user.fullName}</span>
        <span>{user.email}</span>
        <span>{user.phone}</span>
        {orderCount !== undefined && <span className="text-muted-foreground">{orderCount} đơn</span>}
      </div>
      {editing ? (
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <Field name="profile-name" label="Họ và tên" error={errors.name}>
            <input id="profile-name" className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </Field>
          <Field name="profile-phone" label="Số điện thoại" error={errors.phone}>
            <input id="profile-phone" type="tel" className={field} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
          </Field>
          {save.isError && <p role="alert" className="text-sm text-destructive">{messageOf(save.error, "Chưa lưu được, vui lòng kiểm tra lại thông tin.")}</p>}
          <div className="flex gap-2">
            <button type="button" className={btnOutline} onClick={() => setEditing(false)}>Hủy</button>
            <button type="submit" disabled={save.isPending} className={btnPrimary}>Lưu</button>
          </div>
        </form>
      ) : (
        <button type="button" className={`${btnOutline} w-fit`} onClick={() => { setName(user.fullName); setPhone(user.phone ?? ""); setErrors({}); setEditing(true); }}>
          Sửa thông tin
        </button>
      )}
    </section>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string; again?: string }>({});
  const [done, setDone] = useState(false);
  const change = useMutation({
    mutationFn: () => changePassword(current, next),
    onSuccess: () => {
      setCurrent("");
      setNext("");
      setAgain("");
      setDone(true);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setDone(false);
    const found = {
      current: current ? undefined : "Nhập mật khẩu hiện tại.",
      next: next.length >= 8 ? undefined : "Mật khẩu tối thiểu 8 ký tự.",
      again: again === next ? undefined : "Hai mật khẩu chưa trùng khớp.",
    };
    setErrors(found);
    if (!found.current && !found.next && !found.again && !change.isPending) change.mutate();
  }

  return (
    <section aria-label="Đổi mật khẩu" className={`${card} flex flex-col gap-3`}>
      <h2 className="text-base font-semibold">Đổi mật khẩu</h2>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <Field name="pw-current" label="Mật khẩu hiện tại" error={errors.current}>
          <input id="pw-current" type="password" className={field} value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </Field>
        <Field name="pw-next" label="Mật khẩu mới (tối thiểu 8 ký tự)" error={errors.next}>
          <input id="pw-next" type="password" className={field} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </Field>
        <Field name="pw-again" label="Xác nhận mật khẩu mới" error={errors.again}>
          <input id="pw-again" type="password" className={field} value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
        </Field>
        {change.isError && <p role="alert" className="text-sm text-destructive">{messageOf(change.error, "Chưa đổi được mật khẩu, vui lòng thử lại.")}</p>}
        {done && <p role="status" className="text-sm text-success">Đã cập nhật mật khẩu mới thành công.</p>}
        <button type="submit" disabled={change.isPending} className={`${btnPrimary} w-fit`}>Đổi mật khẩu</button>
      </form>
    </section>
  );
}
