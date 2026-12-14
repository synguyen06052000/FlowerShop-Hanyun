import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { btnOutline } from "@/customer/styles";

type Props<T> = { query: UseQueryResult<T>; children: (data: T) => ReactNode };

/** Trạng thái đang tải và lỗi dùng chung cho mọi màn đọc dữ liệu. */
export default function QueryState<T>({ query, children }: Props<T>) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p>Không tải được dữ liệu.</p>
        <button type="button" className={btnOutline} onClick={() => void query.refetch()}>
          Thử lại
        </button>
      </div>
    );
  }
  return <p className="px-4 py-16 text-center text-muted-foreground">Đang tải…</p>;
}
