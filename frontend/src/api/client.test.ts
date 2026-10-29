import { http, HttpResponse } from "msw";
import { api, getAccessToken, onLogout, setTokens } from "@/api/client";
import { server } from "@/test/server";

test("client refreshes token once on 401 and retries", async () => {
  setTokens({ access: "old", refresh: "r1" });
  let refreshCalls = 0;
  server.use(
    http.get("/api/v1/users/me/", ({ request }) =>
      request.headers.get("Authorization") === "Bearer new"
        ? HttpResponse.json({ email: "a@b.kg" })
        : HttpResponse.json({ detail: "expired" }, { status: 401 }),
    ),
    http.post("/api/v1/auth/refresh/", async ({ request }) => {
      refreshCalls += 1;
      const body = (await request.json()) as { refresh: string };
      expect(body.refresh).toBe("r1");
      return HttpResponse.json({ access: "new", refresh: "r2" });
    }),
  );
  const [a, b] = await Promise.all([api.get("/users/me/"), api.get("/users/me/")]);
  expect(a.data.email).toBe("a@b.kg");
  expect(b.data.email).toBe("a@b.kg");
  expect(refreshCalls).toBe(1);
  expect(getAccessToken()).toBe("new");
});

test("client logs out when refresh fails", async () => {
  setTokens({ access: "old", refresh: "bad" });
  const spy = vi.fn();
  const off = onLogout(spy);
  server.use(
    http.get("/api/v1/users/me/", () => HttpResponse.json({}, { status: 401 })),
    http.post("/api/v1/auth/refresh/", () => HttpResponse.json({}, { status: 401 })),
  );
  await expect(api.get("/users/me/")).rejects.toBeTruthy();
  expect(spy).toHaveBeenCalledTimes(1);
  expect(getAccessToken()).toBeNull();
  off();
});

test("client does not try to refresh without a refresh token", async () => {
  server.use(http.get("/api/v1/users/me/", () => HttpResponse.json({}, { status: 401 })));
  await expect(api.get("/users/me/")).rejects.toMatchObject({ response: { status: 401 } });
});
