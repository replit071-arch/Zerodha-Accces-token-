require("dotenv").config();

const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = process.env.PORT || 3000;

const ZERODHA_API_KEY = process.env.ZERODHA_API_KEY;
const ZERODHA_API_SECRET = process.env.ZERODHA_API_SECRET;
const FRONTEND_URL = process.env.FRONTEND_URL;

function getAllowedOrigins() {
  if (!FRONTEND_URL) {
    return [];
  }

  return FRONTEND_URL.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function validateEnvironment() {
  const missing = [];

  if (!ZERODHA_API_KEY) missing.push("ZERODHA_API_KEY");
  if (!ZERODHA_API_SECRET) missing.push("ZERODHA_API_SECRET");
  if (!FRONTEND_URL) missing.push("FRONTEND_URL");

  return missing;
}

function generateChecksum(apiKey, requestToken, apiSecret) {
  return crypto
    .createHash("sha256")
    .update(apiKey + requestToken + apiSecret)
    .digest("hex");
}

function sanitizeRequestToken(rawToken) {
  if (typeof rawToken !== "string") {
    return "";
  }

  return rawToken.trim();
}

function mapZerodhaErrorMessage(message) {
  const normalized = (message || "").toLowerCase();

  if (
    normalized.includes("expired") ||
    normalized.includes("invalid") ||
    normalized.includes("token")
  ) {
    return "Request token is invalid or expired.";
  }

  return "Unable to generate access token. Please try again.";
}

app.set("trust proxy", 1);

app.use(
  cors({
    origin(origin, callback) {
      const allowedOrigins = getAllowedOrigins();

      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  })
);

app.use(express.json({ limit: "10kb" }));

const tokenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Zerodha token generator API is running",
    health: "/api/health",
    generateToken: "POST /api/generate-token",
  });
});

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Backend is running",
  });
});

app.post("/api/generate-token", tokenLimiter, async (req, res) => {
  try {
    const missingEnv = validateEnvironment();
    if (missingEnv.length > 0) {
      console.error("Missing environment variables:", missingEnv.join(", "));
      return res.status(500).json({
        success: false,
        message: "Server configuration error. Please contact the administrator.",
      });
    }

    const requestToken = sanitizeRequestToken(req.body?.request_token);

    if (!requestToken) {
      return res.status(400).json({
        success: false,
        message: "Request token is required.",
      });
    }

    if (requestToken.length > 512) {
      return res.status(400).json({
        success: false,
        message: "Request token is invalid.",
      });
    }

    const checksum = generateChecksum(
      ZERODHA_API_KEY,
      requestToken,
      ZERODHA_API_SECRET
    );

    const body = new URLSearchParams({
      api_key: ZERODHA_API_KEY,
      request_token: requestToken,
      checksum,
    });

    let response;
    try {
      response = await fetch("https://api.kite.trade/session/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });
    } catch (networkError) {
      console.error("Network error while contacting Zerodha API:", networkError.message);
      return res.status(502).json({
        success: false,
        message: "Unable to reach Zerodha API. Please try again later.",
      });
    }

    let responseData;
    const contentType = response.headers.get("content-type") || "";

    try {
      if (contentType.includes("application/json")) {
        responseData = await response.json();
      } else {
        const text = await response.text();
        console.error("Unexpected non-JSON response from Zerodha API:", {
          status: response.status,
        });
        return res.status(502).json({
          success: false,
          message: "Unexpected response from Zerodha API.",
        });
      }
    } catch (parseError) {
      console.error("Failed to parse Zerodha API response:", parseError.message);
      return res.status(502).json({
        success: false,
        message: "Unexpected response from Zerodha API.",
      });
    }

    if (!response.ok) {
      console.error("Zerodha API error:", {
        status: response.status,
        errorType: responseData?.error_type || "unknown",
      });

      const userMessage = mapZerodhaErrorMessage(responseData?.message);

      if (response.status >= 400 && response.status < 500) {
        return res.status(400).json({
          success: false,
          message: userMessage,
        });
      }

      return res.status(502).json({
        success: false,
        message: "Zerodha API is temporarily unavailable. Please try again later.",
      });
    }

    if (
      responseData?.status !== "success" ||
      !responseData?.data?.access_token
    ) {
      console.error("Zerodha API returned unexpected payload:", {
        status: responseData?.status || "unknown",
      });

      return res.status(502).json({
        success: false,
        message: mapZerodhaErrorMessage(responseData?.message),
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        access_token: responseData.data.access_token,
      },
      message: "Token Generated Successfully",
    });
  } catch (error) {
    console.error("Unhandled error in /api/generate-token:", error.message);
    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred. Please try again.",
    });
  }
});

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found.",
  });
});

app.use((err, _req, res, _next) => {
  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({
      success: false,
      message: "Request blocked by CORS policy.",
    });
  }

  console.error("Unhandled middleware error:", err.message);
  return res.status(500).json({
    success: false,
    message: "An unexpected error occurred.",
  });
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Stop the other process or set a different PORT.`);
    process.exit(1);
  }

  console.error("Server failed to start:", error.message);
  process.exit(1);
});
