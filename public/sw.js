self.addEventListener("push", (e) =>
  e.waitUntil(
    self.registration.showNotification("Lock In", {
      body: e.data?.text() || "Open today’s plan",
      tag: "lockin",
      icon: "/favicon.svg",
    }),
  ),
);
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow("/"));
});
