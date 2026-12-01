function asset(file) {
    return `./${file || ""}`;
}

const PRECACHENAME = "barber-platinum-precache-v12";
const OFFLINEURL = asset("offline.html");
const PRECACHEFILES = [
    asset("manifest.json"),
    asset("index.html"),
    asset("admin.html"),
    asset("nosotros.html"),
    asset("servicios.html"),
    asset("portafolio.html"),
    asset("contacto.html"),
    OFFLINEURL,
    asset("assets/img/BarberPlatinum-Logo.ico"),
    asset("assets/img/logo/BarberPlatinum-Logo.png"),
    asset("assets/img/logo/BarberPlatinum-192x192.png"),
    asset("assets/img/logo/BarberPlatinum-512x512.png"),
    asset("assets/img/logo/BarberPlatinum-maskable.png"),
    asset("assets/img/hero/h1hero.jpg"),
    asset("assets/img/gallery/about.jpg"),
    asset("assets/img/gallery/pricing2.jpg"),
    asset("assets/img/gallery/section02.png"),
    asset("assets/img/gallery/gallery1.jpg"),
    asset("assets/img/gallery/gallery2.jpg"),
    asset("assets/img/gallery/gallery3.jpg"),
    asset("assets/img/gallery/gallery4.jpg"),
    asset("assets/img/gallery/footer_bg.png"),
    asset("assets/css/custom.css"),
    asset("assets/css/admin.css"),
    asset("assets/css/bootstrap.min.css"),
    asset("assets/css/owl.carousel.min.css"),
    asset("assets/css/slicknav.css"),
    asset("assets/css/flaticon.css"),
    asset("assets/css/gijgo.css"),
    asset("assets/css/animate.min.css"),
    asset("assets/css/animated-headline.css"),
    asset("assets/css/magnific-popup.css"),
    asset("assets/css/fontawesome-all.min.css"),
    asset("assets/css/themify-icons.css"),
    asset("assets/css/slick.css"),
    asset("assets/css/nice-select.css"),
    asset("assets/css/style.css"),
    asset("assets/fonts/Flaticon.woff2"),
    asset("assets/fonts/fa-solid-900.woff2"),
    asset("assets/fonts/fa-regular-400.woff2"),
    asset("assets/fonts/fa-brands-400.woff2"),
    asset("assets/fonts/themify.woff"),
    asset("assets/fonts/gijgo-material.woff"),
    asset("assets/js/reservas.js"),
    asset("assets/js/barber-profiles.js"),
    asset("assets/js/admin.js"),
    asset("assets/js/pwa-app.js"),
    asset("assets/js/vendor/modernizr-3.5.0.min.js"),
    asset("assets/js/vendor/jquery-1.12.4.min.js"),
    asset("assets/js/popper.min.js"),
    asset("assets/js/bootstrap.min.js"),
    asset("assets/js/jquery.slicknav.min.js"),
    asset("assets/js/owl.carousel.min.js"),
    asset("assets/js/slick.min.js"),
    asset("assets/js/wow.min.js"),
    asset("assets/js/animated.headline.js"),
    asset("assets/js/jquery.counterup.min.js"),
    asset("assets/js/waypoints.min.js"),
    asset("assets/js/hover-direction-snake.min.js"),
    asset("assets/js/jquery.magnific-popup.js"),
    asset("assets/js/gijgo.min.js"),
    asset("assets/js/jquery.nice-select.min.js"),
    asset("assets/js/jquery.sticky.js"),
    asset("assets/js/plugins.js"),
    asset("assets/js/main.js")
];

self.addEventListener("install", function (event) {
    event.waitUntil(
        caches.open(PRECACHENAME)
            .then(function (cache) {
                return Promise.all(PRECACHEFILES.map(function (file) {
                    return cache.add(file).catch(function (error) {
                        console.error("No se pudo guardar en caché:", file, error);
                    });
                }));
            })
            .then(function () {
                return self.skipWaiting();
            })
    );
});

self.addEventListener("activate", function (event) {
    event.waitUntil(
        caches.keys()
            .then(function (cacheNames) {
                return Promise.all(cacheNames
                    .filter(function (cacheName) {
                        return cacheName.indexOf("barber-platinum-precache-") === 0 &&
                            cacheName !== PRECACHENAME;
                    })
                    .map(function (cacheName) {
                        return caches.delete(cacheName);
                    }));
            })
            .then(function () {
                return self.clients.claim();
            })
    );
});

self.addEventListener("fetch", function (event) {
    const request = event.request;
    const requestUrl = new URL(request.url);

    if (request.method !== "GET" || requestUrl.origin !== self.location.origin) {
        return;
    }

    if (requestUrl.pathname.indexOf("/api/") !== -1 || requestUrl.pathname.endsWith("/ping.php")) {
        event.respondWith(fetch(request));
        return;
    }

    if (request.mode === "navigate") {
        event.respondWith(
            fetch(request).catch(async function () {
                const cache = await caches.open(PRECACHENAME);
                const cachedPage = await cache.match(request, { ignoreSearch: true });
                if (cachedPage) {
                    return cachedPage;
                }

                const homePage = await cache.match(asset("index.html"));
                if (homePage) {
                    return homePage;
                }

                const offlinePage = await cache.match(OFFLINEURL);
                if (offlinePage) {
                    return offlinePage;
                }

                return new Response("Sin conexión. Vuelve a intentarlo cuando tengas internet.", {
                    status: 503,
                    statusText: "Sin conexión",
                    headers: { "Content-Type": "text/plain; charset=utf-8" }
                });
            })
        );
        return;
    }

    event.respondWith(
        caches.open(PRECACHENAME)
            .then(async function (cache) {
                const cachedResponse = await cache.match(request);
                if (cachedResponse) {
                    return cachedResponse;
                }

                const response = await fetch(request);
                if (response.ok && response.type === "basic") {
                    await cache.put(request, response.clone());
                }
                return response;
            })
    );
});

self.addEventListener("push", function (event) {
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch (error) {
        console.error("El contenido de la notificación no es válido:", error);
    }

    event.waitUntil(
        self.registration.showNotification(data.title || "Barber Platinum", {
            body: data.body || "",
            icon: data.icon || asset("assets/img/logo/BarberPlatinum-192x192.png"),
            data: { url: data.url || "./" }
        })
    );
});

self.addEventListener("notificationclick", function (event) {
    event.notification.close();
    const data = event.notification.data || {};
    const target = new URL(data.url || "./", self.location.href);

    if (target.origin !== self.location.origin) {
        return;
    }

    event.waitUntil(
        self.clients.matchAll({ type: "window", includeUncontrolled: true })
            .then(function (clients) {
                for (const client of clients) {
                    if (client.url.indexOf(self.location.origin) === 0) {
                        if ("navigate" in client && client.url !== target.href) {
                            return client.navigate(target.href).then(function () {
                                return client.focus();
                            });
                        }
                        return client.focus();
                    }
                }
                return self.clients.openWindow(target.href);
            })
    );
});
