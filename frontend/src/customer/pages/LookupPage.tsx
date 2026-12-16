import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import Field from "@/customer/components/Field";
import { btnAccent, card, container, field } from "@/customer/styles";
import { lookupOrder, OrderNotFoundError } from "@/shared/orders/api";

const NOT_FOUND = "Không tìm thấy đơn. Kiểm tra lại mã đơn và số điện thoại/email đặt hàng.";

export default function LookupPage() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [code, setCode] = useState("");
  const [contact, setContact] = useState("");
  const [errors, setErrors] = useState<{ code?: string; contact?: string }>({});

  // Cờ đồng bộ: hai lần bấm sát nhau có thể đến trước khi nút kịp bị khóa.
  const sending = useRef(false);
  const search = useMutation({
    mutationFn: async () => {
      sending.current = true;
      try {
        return await lookupOrder(code, contact);
      } finally {
        sending.current = false;
      }
    },
    onSuccess: (order) => {
      client.setQueryData(["order", order.token], order);
      void navigate(`/don-hang/${order.token}`);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (search.isPending || sending.current) return;
    const next = {
      code: code.trim() ? undefined : "Nhập mã đơn hàng.",
      contact: contact.trim() ? undefined : "Nhập số điện thoại hoặc email đặt hàng.",
    };
    setErrors(next);
    if (!next.code && !next.contact) {
      sending.current = true;
      search.mutate();
    }
  }

  const failure = search.error
    ? search.error instanceof OrderNotFoundError
      ? NOT_FOUND
      : "Chưa tra cứu được, vui lòng thử lại sau ít phút."
    : null;

  return (
    <div className={`${container} flex flex-col items-center gap-6 py-16`}>
      <div className="flex max-w-[39rem] flex-col gap-2 text-center">
        <h1 className="font-heading text-4xl font-semibold">Tra cứu đơn hàng</h1>
        <p className="text-muted-foreground">
          Dành cho khách đặt hoa không cần tài khoản. Nhập mã đơn và số điện thoại hoặc email đặt hàng để xem tiến độ
          giao hàng. Có tài khoản? <Link to="/dang-nhap" className="text-link underline">Đăng nhập</Link> để xem tất
          cả đơn.
        </p>
      </div>
      <form onSubmit={submit} noValidate className={`${card} flex w-full max-w-[39rem] flex-col gap-4`}>
        <Field name="code" label="Mã đơn hàng" error={errors.code}>
          <input id="code" className={field} value={code} onChange={(e) => setCode(e.target.value)} placeholder="HY261214AB1K" autoComplete="off" />
        </Field>
        <Field name="contact" label="Số điện thoại hoặc Email người đặt" error={errors.contact}>
          <input id="contact" className={field} value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="off" />
        </Field>
        {failure && (
          <p role="alert" className="text-sm text-destructive">
            {failure}
          </p>
        )}
        <button type="submit" disabled={search.isPending} className={btnAccent}>
          Tra cứu đơn hàng
        </button>
      </form>
    </div>
  );
}
