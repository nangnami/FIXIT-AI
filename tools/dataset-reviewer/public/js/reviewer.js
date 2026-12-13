async function checkServer() {
    const status = document.getElementById("server-status");
    const version = document.getElementById("server-version");

    try {
        const response = await fetch("/api/health", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Health request failed.");
        }

        const data = await response.json();

        if (data.status !== "ok") {
            throw new Error("Unexpected server status.");
        }

        status.textContent = "Local server connected";
        status.className = "status-online";

        version.textContent =
            `Version ${data.version} | ${data.mode} mode`;

    } catch {
        status.textContent = "Local server unavailable";
        status.className = "status-offline";
        version.textContent = "";
    }
}

checkServer();