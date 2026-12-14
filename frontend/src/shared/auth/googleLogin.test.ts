import { googleLoginUrl, startGoogleLogin } from "./googleLogin";

const URL_FOR_ACCOUNT =
  "http://localhost:8000/auth/google/login?return_to=%2Ftai-khoan%3Ftab%3Ddon";

afterEach(() => vi.unstubAllGlobals());

test("builds login URL with encoded return path", () =>
  expect(googleLoginUrl("/tai-khoan?tab=don")).toBe(URL_FOR_ACCOUNT));

test("starting login navigates the browser to that URL", () => {
  const location = { href: "" };
  vi.stubGlobal("location", location);
  startGoogleLogin("/tai-khoan?tab=don");
  expect(location.href).toBe(URL_FOR_ACCOUNT);
});
