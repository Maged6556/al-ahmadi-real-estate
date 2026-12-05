import express from "express";
import { UserRole } from "@prisma/client";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../../middleware/error.js";
import { requestId } from "../../middleware/request-id.js";
import type { AuthService, PublicUser } from "../auth/auth.service.js";
import { createAdsenseRouter } from "./adsense.routes.js";

function publicUser(id: string, role: UserRole): PublicUser {
  return {
    id,
    email: `${id}@example.test`,
    name: null,
    role,
    preferredLocale: "en",
    emailVerifiedAt: null,
  };
}

function testApp() {
  const users = new Map([
    ["admin", publicUser("admin-id", UserRole.ADMIN)],
    ["other-admin", publicUser("other-admin-id", UserRole.ADMIN)],
    ["editor", publicUser("editor-id", UserRole.EDITOR)],
  ]);
  const authService = {
    async authenticate(token: string | undefined) {
      return token ? (users.get(token) ?? null) : null;
    },
  } as unknown as AuthService;
  const app = express();
  app.use(requestId);
  app.use(express.json());
  app.use(
    "/api/adsense",
    createAdsenseRouter(
      authService,
      (origin) => origin === "http://localhost:3000",
    ),
  );
  app.use(errorHandler);
  return app;
}

describe("AdSense API access controls", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("blocks anonymous and editor access to account status", async () => {
    const app = testApp();

    const anonymous = await request(app).get("/api/adsense/status");
    const editor = await request(app)
      .get("/api/adsense/status")
      .set("Authorization", "Bearer editor");

    expect(anonymous.status).toBe(401);
    expect(editor.status).toBe(403);
  });

  it("binds the OAuth state to the admin who started the flow", async () => {
    vi.stubEnv(
      "GOOGLE_ADSENSE_CLIENT_ID",
      "test-client.apps.googleusercontent.com",
    );
    vi.stubEnv("GOOGLE_ADSENSE_CLIENT_SECRET", "test-client-secret");
    vi.stubEnv(
      "GOOGLE_ADSENSE_REDIRECT_URI",
      "https://api.example.test/api/adsense/callback",
    );
    const app = testApp();
    const authUrlResponse = await request(app)
      .get("/api/adsense/auth-url")
      .set("Authorization", "Bearer admin");
    const state = new URL(authUrlResponse.body.authUrl).searchParams.get(
      "state",
    );

    const callback = await request(app)
      .get("/api/adsense/callback")
      .query({ code: "authorization-code", state })
      .set("Authorization", "Bearer other-admin");

    expect(authUrlResponse.status).toBe(200);
    expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(callback.status).toBe(403);
  });

  it("does not accept or return OAuth tokens from the refresh endpoint", async () => {
    const response = await request(testApp())
      .post("/api/adsense/refresh")
      .set("Authorization", "Bearer admin")
      .set("Origin", "http://localhost:3000")
      .set("X-Requested-With", "XMLHttpRequest")
      .send({ refreshToken: "attacker-controlled-token" });

    expect(response.status).toBe(401);
    expect(response.body).not.toHaveProperty("tokens");
    expect(JSON.stringify(response.body)).not.toContain(
      "attacker-controlled-token",
    );
  });
});
