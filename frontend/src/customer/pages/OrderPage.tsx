import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import OrderDetail from "@/customer/components/OrderDetail";
import QueryState from "@/customer/components/QueryState";
import { btnPrimary, container } from "@/customer/styles";
import { cancelOrder, CancelRejectedError, getOrderByToken } from "@/shared/orders/api";

export default function OrderPage() {
  const { token = "" } = useParams();
  const client = useQueryClient();
  const key = ["order", token];
  const order = useQuery({ queryKey: key, queryFn: () => getOrderByToken(token) });

  const cancel = useMutation({
    mutationFn: () => cancelOrder(token),
    onSuccess: (updated) => client.setQueryData(key, updated),
    // Bị từ chối nghĩa là đơn đã khác lúc khách mở trang: tải lại để thấy đúng trạng thái.
    onError: () => void client.invalidateQueries({ queryKey: key }),
  });

  const cancelError = cancel.error
    ? cancel.error instanceof CancelRejectedError
      ? cancel.error.message
      : "Chưa hủy được đơn, vui lòng thử lại."
    : null;

  return (
    <div className={`${container} flex flex-col gap-4 py-8`}>
      <Link to="/tra-cuu" className="w-fit text-sm text-link underline">
        ← Quay lại tra cứu
      </Link>
      <QueryState query={order}>
        {(found) =>
          found ? (
            <OrderDetail
              order={found}
              onCancel={() => cancel.mutate()}
              cancelling={cancel.isPending}
              cancelError={cancelError}
            />
          ) : (
            <div className="flex flex-col items-start gap-3">
              <h1 className="font-heading text-2xl font-semibold">Không tìm thấy đơn hàng</h1>
              <p className="text-sm text-muted-foreground">Đường dẫn có thể đã sai. Hãy tra cứu lại bằng mã đơn.</p>
              <Link to="/tra-cuu" className={btnPrimary}>Tra cứu đơn</Link>
            </div>
          )
        }
      </QueryState>
    </div>
  );
}
