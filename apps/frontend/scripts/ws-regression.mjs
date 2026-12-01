import { io } from "socket.io-client";

const targetUrl = process.argv[2] ?? "http://localhost:3002";
const socket = io(targetUrl, { path: "/socket.io", transports: ["websocket", "polling"] });

const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail: JSON.stringify(detail)?.slice(0, 160) });
  console.log(`${ok ? "PASS" : "FAIL"} ${name} ${JSON.stringify(detail)?.slice(0, 160)}`);
};

socket.on("connection:established", (payload) => {
  record("connection:established", typeof payload?.clientId === "string" && typeof payload?.timestamp === "string", payload);
  runTests();
});

socket.on("metrics:realtime", (payload) => {
  record("metrics:realtime", typeof payload?.cpu === "number" && typeof payload?.memory === "number" && typeof payload?.deviceId === "string", payload);
});

socket.on("metrics:start", (payload) => {
  record("metrics:start-event", payload?.data === "success" && typeof payload?.deviceId === "string", payload);
});

socket.on("metrics:stop", (payload) => {
  record("metrics:stop-event", payload?.data === "success" && typeof payload?.deviceId === "string", payload);
});

socket.on("pong", (payload) => {
  record("pong-event", payload === undefined, payload ?? "(no payload)");
});

async function runTests() {
  socket.emit("device:subscribe", { deviceIds: [] }, (response) => {
    record("device:subscribe", response?.data === "success" && response?.subscribedDevices?.[0] === "local-dev-machine", response);
  });
  socket.emit("device:subscribe", { deviceIds: ["dev-1"] }, (response) => {
    record("device:subscribe-explicit", response?.subscribedDevices?.[0] === "dev-1", response);
  });
  socket.emit("device:unsubscribe", { deviceIds: ["dev-1"] }, (response) => {
    record("device:unsubscribe", response?.data === "success" && response?.unsubscribedDevices?.[0] === "dev-1", response);
  });
  socket.emit("metrics:start", {}, (response) => {
    record("metrics:start-ack", response?.data === "success" && response?.deviceId === "local-dev-machine", response);
  });
  socket.emit("metrics:status", {}, (response) => {
    record("metrics:status", response?.data === "streaming" && response?.subscriberCount >= 1, response);
  });
  socket.emit("ping", {}, (response) => {
    record("ping-ack", response?.data === "pong" && typeof response?.timestamp === "string", response);
  });
  socket.timeout(5000).emit("ping", (err) => {
    record("ping-ack-bare", err === null, err ? err.message : "ack received");
  });
  setTimeout(() => {
    socket.emit("metrics:stop", {}, (response) => {
      record("metrics:stop-ack", response?.data === "success", response);
    });
    socket.emit("metrics:status", {}, (response) => {
      record("metrics:status-after-stop", response?.data === "stopped" && response?.subscriberCount === 0, response);
    });
    socket.emit("alert:trigger", { alertId: "zzz" }, (response) => {
      record("alert:trigger-no-access", response === undefined || response === null, response ?? "(no ack)");
    });
    socket.emit("device:metrics", { deviceId: "zzz", cpu: 1 }, (response) => {
      record("device:metrics-no-access", response === undefined || response === null, response ?? "(no ack)");
    });
    setTimeout(() => {
      socket.close();
      const failed = results.filter((item) => !item.ok);
      console.log(`\nSUMMARY ${results.length - failed.length}/${results.length} passed`);
      process.exit(failed.length > 0 ? 1 : 0);
    }, 1500);
  }, 9000);
}

socket.on("connect_error", (error) => {
  console.log("CONNECT_ERROR", error.message);
  process.exit(1);
});

setTimeout(() => {
  console.log("TIMEOUT waiting connection:established");
  process.exit(1);
}, 20000);
