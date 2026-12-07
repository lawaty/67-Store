import { describe, expect, it } from "vitest";
import { readEnv } from "@/env";

describe("readEnv", () => {
  it("should return the full environment", () => {
    const env = readEnv({
      G2BULK_API_KEY: "api-key",
      G2BULK_BASE_URL: "https://api.example.com/",
      G2BULK_WEBHOOK_SECRET: "webhook-secret",
      PAYMENT_PROVIDER: "custom",
    });

    expect(env).toEqual({
      g2bulkApiKey: "api-key",
      g2bulkBaseUrl: "https://api.example.com",
      g2bulkWebhookSecret: "webhook-secret",
      supportEmail: "",
      paymentMode: "custom",
      authSecret: "",
      adminPassword: "",
      jobsSecret: "",
      allowFakeFulfilment: false,
      allowFakePayments: false,
      workersAutostart: true,
      workersTickIntervalMs: 60_000,
      coinPurchasesEnabled: false,
      appUrl: "",
    });
  });

  it("should throw an error if G2BULK_API_KEY is missing", () => {
    expect(() =>
      readEnv({
        G2BULK_BASE_URL: "https://api.example.com/",
        G2BULK_WEBHOOK_SECRET: "webhook-secret",
        PAYMENT_PROVIDER: "custom",
      })
    ).toThrow("G2BULK_API_KEY is required");
  });

  it("should throw an error if G2BULK_API_KEY is blank", () => {
    expect(() =>
      readEnv({
        G2BULK_API_KEY: " ",
        G2BULK_BASE_URL: "https://api.example.com/",
        G2BULK_WEBHOOK_SECRET: "webhook-secret",
        PAYMENT_PROVIDER: "custom",
      })
    ).toThrow("G2BULK_API_KEY is required");
  });

  it("should default G2BULK_BASE_URL to https://api.g2bulk.com", () => {
    const env = readEnv({
      G2BULK_API_KEY: "api-key",
      G2BULK_WEBHOOK_SECRET: "webhook-secret",
      PAYMENT_PROVIDER: "custom",
    });

    expect(env.g2bulkBaseUrl).toBe("https://api.g2bulk.com");
  });

  it("should strip trailing slash from G2BULK_BASE_URL", () => {
    const env = readEnv({
      G2BULK_API_KEY: "api-key",
      G2BULK_BASE_URL: "https://api.example.com/",
      G2BULK_WEBHOOK_SECRET: "webhook-secret",
      PAYMENT_PROVIDER: "custom",
    });

    expect(env.g2bulkBaseUrl).toBe("https://api.example.com");
  });

  it("should default PAYMENT_PROVIDER to fake", () => {
    const env = readEnv({
      G2BULK_API_KEY: "api-key",
      G2BULK_BASE_URL: "https://api.example.com/",
      G2BULK_WEBHOOK_SECRET: "webhook-secret",
    });

    expect(env.paymentMode).toBe("fake");
  });

  it("should throw an error if PAYMENT_PROVIDER is unknown", () => {
    expect(() =>
      readEnv({
        G2BULK_API_KEY: "api-key",
        G2BULK_BASE_URL: "https://api.example.com/",
        G2BULK_WEBHOOK_SECRET: "webhook-secret",
        PAYMENT_PROVIDER: "unknown",
      })
    ).toThrow("PAYMENT_PROVIDER must be one of fake, custom");
  });

  it("should default authSecret and adminPassword to empty when absent", () => {
    const env = readEnv({
      G2BULK_API_KEY: "api-key",
    });

    expect(env.authSecret).toBe("");
    expect(env.adminPassword).toBe("");
  });

  it("should trim authSecret and adminPassword when present", () => {
    const env = readEnv({
      G2BULK_API_KEY: "api-key",
      AUTH_SECRET: " secret ",
      ADMIN_PASSWORD: " password ",
    });

    expect(env.authSecret).toBe("secret");
    expect(env.adminPassword).toBe("password");
  });

  it("should trim all values", () => {
    const env = readEnv({
      G2BULK_API_KEY: " api-key ",
      G2BULK_BASE_URL: " https://api.example.com/ ",
      G2BULK_WEBHOOK_SECRET: " webhook-secret ",
      PAYMENT_PROVIDER: " custom ",
    });

    expect(env).toEqual({
      g2bulkApiKey: "api-key",
      g2bulkBaseUrl: "https://api.example.com",
      g2bulkWebhookSecret: "webhook-secret",
      supportEmail: "",
      paymentMode: "custom",
      authSecret: "",
      adminPassword: "",
      jobsSecret: "",
      allowFakeFulfilment: false,
      allowFakePayments: false,
      workersAutostart: true,
      workersTickIntervalMs: 60_000,
      coinPurchasesEnabled: false,
      appUrl: "",
    });
  });

  it("should parse ALLOW_FAKE_PAYMENTS", () => {
    expect(readEnv({ G2BULK_API_KEY: "k", ALLOW_FAKE_PAYMENTS: "true" }).allowFakePayments).toBe(true);
    expect(readEnv({ G2BULK_API_KEY: "k" }).allowFakePayments).toBe(false);
    expect(readEnv({ G2BULK_API_KEY: "k", ALLOW_FAKE_PAYMENTS: "false" }).allowFakePayments).toBe(false);
  });

  it("should parse ALLOW_COIN_PURCHASES", () => {
    expect(readEnv({ G2BULK_API_KEY: "k", ALLOW_COIN_PURCHASES: "true" }).coinPurchasesEnabled).toBe(true);
    expect(readEnv({ G2BULK_API_KEY: "k", ALLOW_COIN_PURCHASES: "TRUE" }).coinPurchasesEnabled).toBe(true);
    expect(readEnv({ G2BULK_API_KEY: "k" }).coinPurchasesEnabled).toBe(false);
    expect(readEnv({ G2BULK_API_KEY: "k", ALLOW_COIN_PURCHASES: "false" }).coinPurchasesEnabled).toBe(false);
  });

  it("should accept custom as PAYMENT_PROVIDER", () => {
    const env = readEnv({ G2BULK_API_KEY: "api-key", PAYMENT_PROVIDER: "custom" });
    expect(env.paymentMode).toBe("custom");
  });

  it("should normalise uppercase CUSTOM to custom", () => {
    const env = readEnv({ G2BULK_API_KEY: "api-key", PAYMENT_PROVIDER: "CUSTOM" });
    expect(env.paymentMode).toBe("custom");
  });

  it("should strip trailing slash from APP_URL", () => {
    const env = readEnv({
      G2BULK_API_KEY: "api-key",
      APP_URL: "https://moba-4fun.lol/",
    });
    expect(env.appUrl).toBe("https://moba-4fun.lol");
  });

  it("should default APP_URL to empty when absent or blank", () => {
    expect(readEnv({ G2BULK_API_KEY: "api-key" }).appUrl).toBe("");
    expect(readEnv({ G2BULK_API_KEY: "api-key", APP_URL: "" }).appUrl).toBe("");
  });

  it("should throw if APP_URL is non-empty and not absolute http(s)", () => {
    expect(() =>
      readEnv({ G2BULK_API_KEY: "api-key", APP_URL: "moba-4fun.lol" })
    ).toThrow("APP_URL must be an absolute http(s) URL");
  });

  it("should normalize and return SUPPORT_EMAIL when valid", () => {
    const env = readEnv({
      G2BULK_API_KEY: "api-key",
      SUPPORT_EMAIL: "  Support@Example.COM  ",
    });
    expect(env.supportEmail).toBe("support@example.com");
  });

  it("should throw if SUPPORT_EMAIL is invalid", () => {
    expect(() =>
      readEnv({ G2BULK_API_KEY: "api-key", SUPPORT_EMAIL: "not-an-email" })
    ).toThrow("SUPPORT_EMAIL must be a valid email address");
  });

  it("should default SUPPORT_EMAIL to empty when absent", () => {
    expect(readEnv({ G2BULK_API_KEY: "api-key" }).supportEmail).toBe("");
  });

  // Paymob-specific env keys removed; provider modes are fake/custom only.
});
