import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import QueryState from "./QueryState";

function Sample({ load }: { load: () => Promise<string> }) {
  const query = useQuery({ queryKey: ["sample"], queryFn: load, retry: false });
  return <QueryState query={query}>{(data) => <p>{data}</p>}</QueryState>;
}

test("shows loading, then an error with a retry that works", async () => {
  const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("x")).mockResolvedValue("xong");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Sample load={load} />
    </QueryClientProvider>,
  );
  expect(screen.getByText("Đang tải…")).toBeInTheDocument();
  await userEvent.click(await screen.findByRole("button", { name: "Thử lại" }));
  expect(await screen.findByText("xong")).toBeInTheDocument();
});
