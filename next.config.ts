import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ekran „Materiały" czyta pliki docs/materialy/*.md w czasie żądania —
  // bez tego wpisu Vercel nie dołączyłby ich do paczki funkcji.
  outputFileTracingIncludes: {
    "/materialy": ["./docs/materialy/**/*"],
    "/materialy/[slug]": ["./docs/materialy/**/*"],
  },
};

export default nextConfig;
