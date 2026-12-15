import { ApiError } from "@/shared/api/client";
import { getMe, login, messageOf } from "./api";

afterEach(() => vi.unstubAllGlobals());

const reply = (body: unknown, status = 200) =>
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(body), { status }));

test("getMe returns null for a visitor (401)", async () => {
  reply({ detail: "Chưa đăng nhập" }, 401);
  expect(await getMe()).toBeNull();
});

test("getMe maps the account to camelCase", async () => {
  reply({ id: 7, email: "a@b.vn", full_name: "Thu Hà", phone: "0908112233", is_admin: false });
  expect(await getMe()).toEqual({ id: 7, email: "a@b.vn", fullName: "Thu Hà", phone: "0908112233" });
});

test("getMe still throws on a server error", async () => {
  reply({ detail: "lỗi" }, 500);
  await expect(getMe()).rejects.toBeInstanceOf(ApiError);
});

test("login keeps the backend message on failure", async () => {
  reply({ detail: "Email hoặc mật khẩu không đúng" }, 401);
  const error = await login("a@b.vn", "x").catch((e) => e);
  expect(messageOf(error, "fallback")).toBe("Email hoặc mật khẩu không đúng");
});

test("messageOf falls back for non-string details (validation errors, network)", () => {
  expect(messageOf(new ApiError(422, { detail: [{ msg: "x" }] }), "Lỗi chung")).toBe("Lỗi chung");
  expect(messageOf(new TypeError("Failed to fetch"), "Lỗi chung")).toBe("Lỗi chung");
});
