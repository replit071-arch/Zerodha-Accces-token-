import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

function App() {
  const [requestToken, setRequestToken] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [status, setStatus] = useState("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const hasGeneratedToken = status === "success" && accessToken;

  async function handleGenerate() {
    const trimmedToken = requestToken.trim();

    if (!trimmedToken) {
      setStatus("error");
      setStatusMessage("Please enter a request token.");
      return;
    }

    if (!API_URL) {
      setStatus("error");
      setStatusMessage("Application is not configured. Missing API URL.");
      return;
    }

    setIsLoading(true);
    setStatus("idle");
    setStatusMessage("");
    setAccessToken("");
    setCopied(false);

    try {
      const response = await fetch(`${API_URL}/api/generate-token`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ request_token: trimmedToken }),
      });

      let data;
      try {
        data = await response.json();
      } catch {
        setStatus("error");
        setStatusMessage("Unexpected response from server. Please try again.");
        return;
      }

      if (!response.ok || !data.success) {
        setStatus("error");
        setStatusMessage(data.message || "Failed to generate access token.");
        return;
      }

      setAccessToken(data.data.access_token);
      setStatus("success");
      setStatusMessage(data.message || "Token Generated Successfully");
    } catch {
      setStatus("error");
      setStatusMessage(
        "Unable to connect to the server. Check your connection and try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCopy() {
    if (!accessToken) return;

    try {
      await navigator.clipboard.writeText(accessToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = accessToken;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "absolute";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function handleReset() {
    setRequestToken("");
    setAccessToken("");
    setStatus("idle");
    setStatusMessage("");
    setCopied(false);
  }

  return (
    <div className="app">
      <main className="container">
        <header className="header">
          <h1>Zerodha Access Token Generator</h1>
          <p className="subtitle">
            Paste your request token from Kite Connect to generate an access
            token.
          </p>
        </header>

        <section className="card">
          <div className="field">
            <label htmlFor="request-token">Request Token</label>
            <input
              id="request-token"
              type="text"
              value={requestToken}
              onChange={(e) => setRequestToken(e.target.value)}
              placeholder="Paste request token here"
              disabled={isLoading}
              autoComplete="off"
              spellCheck={false}
            />
          </div>

          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleGenerate}
              disabled={isLoading || !requestToken.trim()}
            >
              {isLoading ? "Generating..." : "Generate Access Token"}
            </button>

            {hasGeneratedToken && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleReset}
                disabled={isLoading}
              >
                Clear / Reset
              </button>
            )}
          </div>

          {hasGeneratedToken && (
            <div className="field">
              <label htmlFor="access-token">Access Token</label>
              <div className="token-row">
                <input
                  id="access-token"
                  type="text"
                  value={accessToken}
                  readOnly
                  className="token-input"
                />
                <button
                  type="button"
                  className="btn btn-copy"
                  onClick={handleCopy}
                  aria-label="Copy access token"
                >
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>
            </div>
          )}

          {(status === "success" || status === "error") && (
            <div
              className={`status status-${status}`}
              role="status"
              aria-live="polite"
            >
              <span className="status-dot" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
