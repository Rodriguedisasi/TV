/* ==========================================
   ROD'SS TV — Gestion réseau & écran hors ligne
   Expose window.RodssNet pour le reste de l'app.
   ========================================== */
(function (global) {
    "use strict";

    var overlay = null;
    var titleEl = null;
    var messageEl = null;
    var hintEl = null;
    var retryBtn = null;
    var continueBtn = null;
    var retryHandler = null;
    var watcher = null;
    var dismissed = false;

    function t(key, fallback) {
        if (typeof global.t === "function") {
            var value = global.t(key);
            if (value && value !== key) return value;
        }
        return fallback;
    }

    function isOnline() {
        try {
            if (global.navigator && global.navigator.connection && global.Connection &&
                global.Connection.NONE !== undefined) {
                return global.navigator.connection.type !== global.Connection.NONE;
            }
        } catch (e) { /* plugin réseau indisponible */ }
        return global.navigator ? global.navigator.onLine !== false : true;
    }

    function cacheElements() {
        overlay = document.getElementById("offlineOverlay");
        titleEl = document.getElementById("offlineTitle");
        messageEl = document.getElementById("offlineMessage");
        hintEl = document.getElementById("offlineHint");
        retryBtn = document.getElementById("offlineRetry");
        continueBtn = document.getElementById("offlineContinue");
    }

    function setRetryBusy(busy) {
        if (!retryBtn) return;
        retryBtn.disabled = !!busy;
        retryBtn.innerHTML = busy
            ? '<span class="offline-spinner" aria-hidden="true"></span><span>' + t("offline.retrying", "Vérification…") + "</span>"
            : "<span>" + t("offline.retry", "Réessayer") + "</span>";
    }

    function startWatcher() {
        if (watcher) return;
        watcher = setInterval(function () {
            if (isOnline()) hide();
        }, 3000);
    }

    function stopWatcher() {
        if (watcher) {
            clearInterval(watcher);
            watcher = null;
        }
    }

    function show(options) {
        options = options || {};
        cacheElements();
        if (!overlay) return;
        if (dismissed && options.reason !== "stream") return;

        if (titleEl) titleEl.textContent = options.title || t("offline.title", "Vous êtes hors ligne");
        if (messageEl) messageEl.textContent = options.message || t("offline.message", "Vérifiez votre connexion Internet puis réessayez.");
        if (hintEl) hintEl.textContent = options.hint || t("offline.hint", "La lecture reprendra automatiquement dès que la connexion sera rétablie.");
        if (continueBtn) continueBtn.classList.toggle("hidden", !!options.hideContinue || isOnline());

        retryHandler = typeof options.onRetry === "function" ? options.onRetry : null;
        setRetryBusy(false);

        overlay.classList.remove("hidden");
        overlay.setAttribute("aria-hidden", "false");
        overlay.dataset.reason = options.reason || "network";
        startWatcher();
    }

    function hide() {
        cacheElements();
        if (!overlay) return;
        overlay.classList.add("hidden");
        overlay.setAttribute("aria-hidden", "true");
        stopWatcher();
    }

    function isVisible() {
        cacheElements();
        return !!(overlay && !overlay.classList.contains("hidden"));
    }

    function retry() {
        cacheElements();
        setRetryBusy(true);

        if (!isOnline()) {
            setTimeout(function () {
                setRetryBusy(false);
                if (messageEl) messageEl.textContent = t("offline.still", "Toujours hors ligne. Vérifiez vos données mobiles ou votre Wi-Fi.");
                if (continueBtn) continueBtn.classList.remove("hidden");
            }, 700);
            return;
        }

        var done = function () { setRetryBusy(false); };
        try {
            if (retryHandler) {
                var result = retryHandler();
                if (result && typeof result.then === "function") result.then(done, done);
                else done();
            } else if (typeof global.retryNetwork === "function") {
                global.retryNetwork();
                done();
            } else if (typeof global.fetchIPTVPlaylist === "function") {
                global.fetchIPTVPlaylist();
                done();
            } else {
                global.location.reload();
            }
        } catch (e) {
            done();
        }
    }

    function safeFetch(url, options) {
        options = options ? Object.assign({}, options) : {};
        var timeout = options.timeout || 15000;
        delete options.timeout;

        if (typeof AbortController === "undefined") {
            return global.fetch(url, options);
        }

        var controller = new AbortController();
        if (options.signal) {
            if (options.signal.aborted) controller.abort();
            else options.signal.addEventListener("abort", function () { controller.abort(); }, { once: true });
        }
        options.signal = controller.signal;

        var timer = setTimeout(function () { controller.abort(); }, timeout);
        return global.fetch(url, options).finally(function () {
            clearTimeout(timer);
        });
    }

    function boot() {
        cacheElements();

        if (retryBtn) retryBtn.addEventListener("click", retry);
        if (continueBtn) {
            continueBtn.addEventListener("click", function () {
                dismissed = true;
                hide();
            });
        }

        global.addEventListener("online", function () {
            dismissed = false;
            hide();
        }, false);

        global.addEventListener("offline", function () {
            show({
                reason: "network",
                message: t("offline.message", "Vérifiez votre connexion Internet puis réessayez.")
            });
        }, false);

        document.addEventListener("online", function () {
            dismissed = false;
            if (isOnline()) hide();
        }, false);
        document.addEventListener("offline", function () {
            show({
                reason: "network",
                message: t("offline.message", "Vérifiez votre connexion Internet puis réessayez.")
            });
        }, false);

        document.addEventListener("resume", checkNow, false);
        document.addEventListener("deviceready", checkNow, false);
        document.addEventListener("visibilitychange", function () {
            if (!document.hidden) checkNow();
        }, false);

        if (!isOnline()) {
            show({
                reason: "network",
                message: t("offline.message", "Vérifiez votre connexion Internet puis réessayez.")
            });
        }
    }

    function checkNow() {
        if (isOnline()) {
            dismissed = false;
            hide();
        }
        else if (!isVisible()) {
            show({
                reason: "network",
                message: t("offline.message", "Vérifiez votre connexion Internet puis réessayez.")
            });
        }
    }

    global.RodssNet = {
        show: show,
        hide: hide,
        isVisible: isVisible,
        isOnline: isOnline,
        retry: retry,
        safeFetch: safeFetch,
        check: checkNow,
        setRetryHandler: function (handler) {
            retryHandler = typeof handler === "function" ? handler : null;
        }
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot, false);
    } else {
        boot();
    }
})(window);
