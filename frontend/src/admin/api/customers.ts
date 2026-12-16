import { apiFetch } from "@/shared/api/client";

export type Customer = {
  email: string;
  name: string;
  phone: string;
  isMember: boolean;
  orderCount: number;
  totalSpent: number;
};

type ApiCustomer = { email: string; name: string; phone: string; is_member: boolean; order_count: number; total_spent: number };

export async function listCustomers(q: string, limit: number, offset: number): Promise<Customer[]> {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (q.trim()) params.set("q", q.trim());
  return (await apiFetch<ApiCustomer[]>(`/admin/customers?${params}`)).map((c) => ({
    email: c.email,
    name: c.name,
    phone: c.phone,
    isMember: c.is_member,
    orderCount: c.order_count,
    totalSpent: c.total_spent,
  }));
}
