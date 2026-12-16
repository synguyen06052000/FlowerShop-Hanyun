import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router";
import Field from "@/customer/components/Field";
import { btnOutline, btnPrimary, card, container, field } from "@/customer/styles";
import { changePassword, messageOf, updateProfile, type CurrentUser } from "@/shared/auth/api";
import { ME_KEY, useCurrentUser } from "@/shared/auth/useCurrentUser";
import { minPrice } from "@/shared/catalog/filter";
import { useProducts } from "@/shared/catalog/queries";
import { useFavorites } from "@/shared/favorites/useFavorites";
import { formatVnd } from "@/shared/format";
import { getMyOrders, type Order } from "@/shared/orders/api";
import { PAYMENT_LABEL, statusLabel } from "@/shared/orders/status";
import { shopTime } from "@/shared/time/shopTime";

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
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="font-heading text-3xl font-semibold">Tài khoản của bạn</h1>
        <p className="text-sm text-muted-foreground">Quản lý thông tin cá nhân, đổi mật khẩu, lịch sử đặt hoa và mẫu yêu thích.</p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_2fr]">
        <Profile user={user} orderCount={orders.data?.length} />
        <div className="flex flex-col gap-6">
          <section aria-label="Lịch sử đơn hàng" className={`${card} flex flex-col gap-3`}>
            <h2 className="text-base font-semibold">Lịch sử đơn hàng gần đây</h2>
            {orders.isPending && <p className="text-sm text-muted-foreground">Đang tải…</p>}
            {orders.isError && <p role="alert" className="text-sm text-destructive">Chưa tải được lịch sử đơn.</p>}
            {orders.data?.length === 0 && (
              <div className="flex flex-col items-start gap-2">
                <p className="text-sm text-muted-foreground">Bạn chưa có đơn nào.</p>
                <Link to="/mau-hoa" className={btnPrimary}>Chọn mẫu hoa</Link>
              </div>
            )}
            <ul className="flex flex-col divide-y divide-border">
              {orders.data?.map((order) => (
                <li key={order.token} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-link">#{order.code}</span>
                      <OrderBadge order={order} />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {shopTime(order.placedAt).format("DD/MM/YYYY")} • Giao {shopTime(order.delivery.date).format("DD/MM")} ({order.delivery.time}) • Tổng{" "}
                      {formatVnd(order.totals.total)}
                    </span>
                  </div>
                  <Link to={`/don-hang/${order.token}`} className="text-xs font-medium text-link">Xem chi tiết →</Link>
                </li>
              ))}
            </ul>
          </section>
          <Favorites />
        </div>
      </div>
    </div>
  );
}

/** Đơn đã xong hoặc đã hủy thì ghi trạng thái; đơn đang chạy thì ghi tình hình thanh toán. */
function OrderBadge({ order }: { order: Order }) {
  const closed = order.status === "hoan_thanh" || order.status === "da_huy";
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${closed ? "bg-tertiary-container text-on-tertiary-container" : "bg-warning-container"}`}>
      {closed ? statusLabel(order.status) : (PAYMENT_LABEL[order.payment.status] ?? order.payment.status)}
    </span>
  );
}

function Favorites() {
  const { ids } = useFavorites();
  const products = useProducts();
  const saved = products.data?.filter((product) => ids.includes(product.id)) ?? [];
  return (
    <section aria-label="Mẫu hoa yêu thích" className={`${card} flex flex-col gap-3`}>
      <h2 className="text-base font-semibold">Mẫu hoa đã lưu yêu thích</h2>
      {products.isError && <p role="alert" className="text-sm text-destructive">Chưa tải được mẫu yêu thích.</p>}
      {products.data && saved.length === 0 && (
        <p className="text-sm text-muted-foreground">Bạn chưa lưu mẫu nào. Bấm biểu tượng trái tim ở mẫu hoa để lưu.</p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        {saved.map((product) => (
          <Link key={product.id} to={`/mau-hoa/${product.slug}`} className="flex items-center gap-3 rounded-lg border border-border p-2 hover:bg-muted">
            <img src={product.images[0]} alt="" loading="lazy" className="size-16 rounded-md object-cover" />
            <span className="flex flex-col gap-1">
              <span className="font-heading text-sm font-semibold">{product.name}</span>
              <span className="font-mono text-xs text-link">Từ {formatVnd(minPrice(product))}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** "Trần Thu Hà" → "TH". */
const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(-2).map((word) => word.charAt(0).toUpperCase()).join("");

function Profile({ user, orderCount }: { user: CurrentUser; orderCount?: number }) {
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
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
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-muted font-heading text-lg font-semibold text-link">
          {initials(user.fullName)}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="font-semibold">{user.fullName}</span>
          <span className="truncate text-xs text-muted-foreground">{user.email}</span>
        </div>
      </div>
      <dl className="flex flex-col gap-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Số điện thoại</dt>
          <dd className="font-mono">{user.phone ?? "Chưa có"}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Đơn đã đặt</dt>
          <dd className="font-mono">{orderCount === undefined ? "…" : `${orderCount} đơn`}</dd>
        </div>
      </dl>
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
        <button type="button" className={btnOutline} onClick={() => { setName(user.fullName); setPhone(user.phone ?? ""); setErrors({}); setEditing(true); }}>
          Cập nhật thông tin
        </button>
      )}
      <button type="button" className={btnOutline} aria-expanded={changingPassword} onClick={() => setChangingPassword(!changingPassword)}>
        Đổi mật khẩu
      </button>
      {changingPassword && <PasswordForm />}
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
    <section aria-label="Đổi mật khẩu" className="flex flex-col gap-3 border-t border-border pt-3">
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
        <button type="submit" disabled={change.isPending} className={`${btnPrimary} w-fit`}>Lưu mật khẩu mới</button>
      </form>
    </section>
  );
}
